import asyncio
import json
import os
import secrets
from collections import deque
from dataclasses import dataclass, field
from typing import Dict, Tuple

from websockets.exceptions import ConnectionClosed
from websockets.server import WebSocketServerProtocol, serve


@dataclass
class Match:
    match_id: str
    seed: str
    players: Tuple[WebSocketServerProtocol, WebSocketServerProtocol]
    results: Dict[WebSocketServerProtocol, dict] = field(default_factory=dict)


waiting_players = deque()
matches: Dict[str, Match] = {}
player_matches: Dict[WebSocketServerProtocol, Match] = {}
queue_lock = asyncio.Lock()


async def send_message(player: WebSocketServerProtocol, message: dict) -> bool:
    try:
        await player.send(json.dumps(message))
        return True
    except ConnectionClosed:
        return False


async def join_queue(player: WebSocketServerProtocol) -> None:
    opponent = None
    match = None
    async with queue_lock:
        if player in player_matches:
            await send_message(player, {"type": "error", "message": "Bạn đang ở trong một trận đấu."})
            return
        if player in waiting_players:
            await send_message(player, {"type": "queued"})
            return
        while waiting_players:
            candidate = waiting_players.popleft()
            if candidate.open:
                opponent = candidate
                break
        if opponent is None:
            waiting_players.append(player)
        else:
            match = Match(
                match_id=secrets.token_urlsafe(9),
                seed=secrets.token_urlsafe(12),
                players=(opponent, player),
            )
            matches[match.match_id] = match
            player_matches[opponent] = match
            player_matches[player] = match

    if match is None:
        await send_message(player, {"type": "queued"})
        return

    for participant in match.players:
        await send_message(
            participant,
            {
                "type": "matched",
                "matchId": match.match_id,
                "seed": match.seed,
            },
        )


async def cancel_queue(player: WebSocketServerProtocol) -> None:
    async with queue_lock:
        try:
            waiting_players.remove(player)
        except ValueError:
            return
    await send_message(player, {"type": "queue_cancelled"})


async def submit_result(player: WebSocketServerProtocol, message: dict) -> None:
    match = player_matches.get(player)
    if not match or message.get("matchId") != match.match_id:
        await send_message(player, {"type": "error", "message": "Không tìm thấy trận đấu đang diễn ra."})
        return

    try:
        result = {
            "score": max(0, min(700, int(message["score"]))),
            "depth": max(0, min(24500, int(message["depth"]))),
            "validAnswers": max(0, min(7, int(message["validAnswers"]))),
        }
    except (KeyError, TypeError, ValueError):
        await send_message(player, {"type": "error", "message": "Kết quả trận đấu không hợp lệ."})
        return

    async with queue_lock:
        if player in match.results:
            return
        match.results[player] = result
        if len(match.results) < 2:
            return
        for participant, own_result in match.results.items():
            other_player = next(candidate for candidate in match.players if candidate != participant)
            other_result = match.results[other_player]
            outcome = (
                "win" if own_result["score"] > other_result["score"]
                else "loss" if own_result["score"] < other_result["score"]
                else "draw"
            )
            await send_message(
                participant,
                {
                    "type": "match_result",
                    "outcome": outcome,
                    "yourScore": own_result["score"],
                    "opponentScore": other_result["score"],
                },
            )
        matches.pop(match.match_id, None)
        for participant in match.players:
            player_matches.pop(participant, None)


async def leave_player(player: WebSocketServerProtocol) -> None:
    opponent = None
    async with queue_lock:
        try:
            waiting_players.remove(player)
        except ValueError:
            pass
        match = player_matches.pop(player, None)
        if match:
            matches.pop(match.match_id, None)
            opponent = next(candidate for candidate in match.players if candidate != player)
            player_matches.pop(opponent, None)
    if opponent:
        await send_message(opponent, {"type": "opponent_left"})


async def handle_connection(player: WebSocketServerProtocol) -> None:
    try:
        async for raw_message in player:
            try:
                message = json.loads(raw_message)
            except json.JSONDecodeError:
                await send_message(player, {"type": "error", "message": "Tin nhắn không hợp lệ."})
                continue
            if not isinstance(message, dict):
                await send_message(player, {"type": "error", "message": "Tin nhắn không hợp lệ."})
                continue
            message_type = message.get("type")
            if message_type == "join_queue":
                await join_queue(player)
            elif message_type == "cancel_queue":
                await cancel_queue(player)
            elif message_type == "submit_result":
                await submit_result(player, message)
            elif message_type == "ping":
                await send_message(player, {"type": "pong"})
            else:
                await send_message(player, {"type": "error", "message": "Yêu cầu không được hỗ trợ."})
    finally:
        await leave_player(player)


async def main() -> None:
    host = "0.0.0.0"
    port = int(os.environ.get("PORT", "8765"))
    async with serve(
        handle_connection,
        host,
        port,
        ping_interval=20,
        ping_timeout=20,
        max_size=4096,
    ):
        print("Puffer matchmaking server listening on %s:%s" % (host, port), flush=True)
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
