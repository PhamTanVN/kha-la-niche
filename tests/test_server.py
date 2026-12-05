import asyncio
import json
import unittest

from websockets import connect, serve

import server


class MatchmakingServerTests(unittest.IsolatedAsyncioTestCase):
    async def test_queue_match_results_and_cancellation(self):
        server.waiting_players.clear()
        server.matches.clear()
        server.player_matches.clear()
        server.queue_lock = asyncio.Lock()

        async with serve(server.handle_connection, "127.0.0.1", 0) as listener:
            port = listener.sockets[0].getsockname()[1]
            uri = "ws://127.0.0.1:%s" % port
            async with connect(uri) as first, connect(uri) as second:
                await first.send(json.dumps({"type": "join_queue"}))
                self.assertEqual(json.loads(await first.recv())["type"], "queued")

                await second.send(json.dumps({"type": "join_queue"}))
                first_match = json.loads(await first.recv())
                second_match = json.loads(await second.recv())
                self.assertEqual(first_match["type"], "matched")
                self.assertEqual(first_match["matchId"], second_match["matchId"])
                self.assertEqual(first_match["seed"], second_match["seed"])

                await first.send(json.dumps({
                    "type": "submit_result",
                    "matchId": first_match["matchId"],
                    "score": 350,
                    "depth": 12000,
                    "validAnswers": 5,
                }))
                with self.assertRaises(asyncio.TimeoutError):
                    await asyncio.wait_for(first.recv(), 0.05)

                await second.send(json.dumps({
                    "type": "submit_result",
                    "matchId": second_match["matchId"],
                    "score": 280,
                    "depth": 9000,
                    "validAnswers": 4,
                }))
                first_result, second_result = await asyncio.gather(first.recv(), second.recv())
                self.assertEqual(json.loads(first_result)["outcome"], "win")
                self.assertEqual(json.loads(second_result)["outcome"], "loss")

            async with connect(uri) as waiting:
                await waiting.send(json.dumps({"type": "join_queue"}))
                self.assertEqual(json.loads(await waiting.recv())["type"], "queued")
                await waiting.send(json.dumps({"type": "cancel_queue"}))
                self.assertEqual(json.loads(await waiting.recv())["type"], "queue_cancelled")


if __name__ == "__main__":
    unittest.main()
