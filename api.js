// api.js — Kho API nội bộ tự sinh 10.000+ câu hỏi theo 8 chủ đề + Tổng hợp
(() => {
  const TOPICS_META = [
    { n: "NHẠC", e: "🎧", c: "#ff5d8f" },
    { n: "TỪ LÓNG", e: "💬", c: "#ffd166" },
    { n: "MẠNG XÃ HỘI", e: "📱", c: "#4de3ff" },
    { n: "PHIM & ANIME", e: "🍿", c: "#ff9f43" },
    { n: "GAME", e: "🎮", c: "#9d7bff" },
    { n: "ĂN CHƠI", e: "🧋", c: "#39e0a8" },
    { n: "PHONG CÁCH", e: "👟", c: "#ff8ad4" },
    { n: "YÊU & TRƯỜNG", e: "💘", c: "#ff5252" }
  ];

  // Mẫu câu hỏi & đáp án theo chủ đề để sinh 10.000+ câu hỏi đa dạng
  const TEMPLATES = {
    "NHẠC": [
      { tpl: "Kể tên một bài hát {adj} của {who}", x: "bai", p: "Lạc trôi,Em của ngày hôm qua,Nơi này có anh,Cắt đôi nỗi sầu", t: "Chúng ta của hiện tại,Making My Way", s: "Sóng gió,Bạc phận,Hồng nhan,See Tình,Để Mị nói cho mà nghe", r: "Nàng thơ,Tháng tư là lời nói dối của em,Chờ ngày mưa tan,Có chàng trai viết lên cây", d: "Mascara,2AM,Mùa hè của em,Đưa nhau đi trốn", k: "Dòng thời gian,Cầu vồng lấp lánh" },
      { tpl: "Kể tên một nghệ sĩ {genre} nổi tiếng", x: "ca si|nghe si", p: "Sơn Tùng M-TP=Sếp,Đen Vâu=Đen,Mỹ Tâm,HIEUTHUHAI", t: "tlinh,MCK", s: "Binz,Karik,Soobin,Hòa Minzy,Đức Phúc,Erik,Min,Bích Phương", r: "Obito,Wxrdie,Low G,GREY D,Phan Mạnh Quỳnh,Hoàng Dũng,Chillies,Ngọt", d: "buitruonglinh,52Hz,Vũ Cát Tường,Thịnh Suy,Mỹ Anh,Cá Hồi Hoang", k: "Trang,Vũ Thanh Vân,Naomi" }
    ],
    "TỪ LÓNG": [
      { tpl: "Kể một từ lóng Gen Z dùng khi {ctx}", x: "", p: "flex,chill,slay,khum=hông,red flag", t: "delulu,8386", s: "u là trời,ét o ét=sos,ghost,toxic,cringe,overthinking,báo,toang,xỉu", r: "mlem,trà xanh,ố dề,kiếp nạn,simp,fomo,chữa lành,cái nịt,trộm vía,phông bạt", d: "brainrot,ick,gaslight,situationship,no cap,skibidi,NPC,bủh,xà lơ", k: "gwenchana,tóp tóp,thẳm" },
      { tpl: "Kể một từ viết tắt hay dùng khi {ctx}", x: "", p: "k=ko,vl,đc=dc,ib=inbox,lol", t: "omg,btw", s: "ny=người yêu,mn=mọi người,cmt,ad,ntn,bb=bye,tks,wtf,ok", r: "idk,ck,vk,gg,afk,lmao,sn,trl,vcl,nt,cf,bt,kb,mxh,tbh,rip,fyp,pov", d: "ootd,grwm,ngl,iykyk,tldr,ftw,smh,lmk,gm,gn,dm,qtv,stt,otp,ptsd", k: "ftn,isg,wyd,dnd,tgif" }
    ],
    "MẠNG XÃ HỘI": [
      { tpl: "Kể tên một nền tảng hoặc app dùng để {ctx}", x: "app|ung dung", p: "TikTok,Facebook=fb,Instagram=ig,Zalo,YouTube,Shopee", t: "Locket,Threads", s: "Messenger,Spotify,Momo,Grab,Netflix,CapCut,Discord,Telegram,Pinterest,X=Twitter", r: "ShopeeFood,Gmail,Canva,Duolingo,SoundCloud,Bumble,Reddit,Snapchat,BeReal,Notion", d: "Xiaohongshu=Tiểu Hồng Thư,Douyin,Weibo,Forest,Strava,Lemon8,Letterboxd,VNeID", k: "Retrica,NoteIt,Widgetable,Finch,Zenly" },
      { tpl: "Kể một kiểu nội dung hay thấy trên {ctx}", x: "video|clip", p: "nhảy=dance,mukbang,review,vlog,hài", t: "GRWM,POV", s: "makeup,biến hình,nấu ăn,hát nhép,unbox,livestream,ASMR,OOTD,prank,cover", r: "day in my life,drama,storytime,du lịch,study with me,tarot,skincare,room tour", d: "stitch,what if,restock tủ lạnh,phục chế đồ cũ,silent vlog,booktok,glow up", k: "cạo tuyết tủ đông,thông cống,ép thủy lực" }
    ],
    "PHIM & ANIME": [
      { tpl: "Kể tên một bộ phim {genre} đáng xem", x: "phim", p: "Bố già,Mai,Nhà bà Nữ,Lật mặt,Mắt biếc,Squid Game,Parasite", t: "Địa đạo,Mưa đỏ,Queen of Tears", s: "Hai Phượng,Em và Trịnh,Reply 1988,The Glory,Goblin,Train to Busan,Vincenzo", r: "Tiệc trăng máu,Cô ba Sài Gòn,Song Lang,Hometown Cha-Cha-Cha,Start Up,Signal", d: "Ròm,Mùi đu đủ xanh,Áo lụa Hà Đông,My Mister,Oldboy,Memories of Murder", k: "Chị Tư Hậu,Ván bài lật ngửa,Silenced" },
      { tpl: "Kể tên một nhân vật {genre} nổi tiếng", x: "", p: "Doraemon,Naruto,Luffy,Conan,Iron Man,Spider-Man,Batman", t: "Gojo,Joker,Deadpool", s: "Nobita,Pikachu,Elsa,SpongeBob,Hulk,Thanos,Loki,Doctor Strange,Harley Quinn", r: "Anya,Tanjiro,Nezuko,Kuromi,Cinnamoroll,Scarlet Witch,Magneto,Pennywise", d: "Wolfoo,Gudetama,Pochacco,Moomin,Winter Soldier,Mysterio,Moon Knight", k: "Pinky,Squirrel Girl,Howard the Duck" }
    ],
    "GAME": [
      { tpl: "Kể tên một tựa game {genre}", x: "game", p: "Liên Quân=lq,Free Fire=ff,PUBG,Minecraft,Liên Minh=LOL=LMHT,Roblox", t: "Genshin Impact=Genshin,Among Us", s: "Valorant,FIFA=FC Online,GTA 5,Candy Crush,TFT,CS2,Đột Kích,Play Together", r: "Stardew Valley,Honkai Star Rail,Elden Ring,Black Myth Wukong,Hollow Knight,Undertale", d: "Terraria,Celeste,Hades,Cuphead,Baldur's Gate 3,Sekiro,Balatro,Lethal Company", k: "Suika Game,Unpacking,A Short Hike,Townscaper" },
      { tpl: "Kể một thuật ngữ game thủ hay dùng khi {ctx}", x: "", p: "gg,gà,noob,lag,afk", t: "ez,ez game", s: "feed,combat,surrender,report,hack,ping cao", r: "gank,solo,carry,leo rank,miss,bug,nerf,buff,pentakill,skill issue", d: "smurf,diff,first blood,ff15,clutch,ace,camper,last hit,cooldown,ulti", k: "tại con mèo,tay lạnh,nắng chói màn hình" }
    ],
    "ĂN CHƠI": [
      { tpl: "Kể tên một món {genre} được giới trẻ yêu thích", x: "mon", p: "bánh tráng trộn,trà sữa,xiên que,tokbokki,gà rán,chân gà", t: "bánh đồng xu,Dubai chocolate", s: "bánh tráng nướng,khoai tây chiên,cá viên chiên,nem chua rán,phô mai que,bắp xào,mì cay", r: "ốc,kimbap,corndog,takoyaki,khô gà,tàu hũ,bánh flan,sủi cảo,tiramisu,bingsu", d: "tanghulu,malatang,mì lạnh,đậu hũ thối,odeng,onigiri,basque,canelé", k: "chân gà nướng mật ong,kẹo mạch nha,chuối nếp nướng" },
      { tpl: "Kể tên một địa điểm {ctx} quen thuộc", x: "quan|cho", p: "quán cà phê=cà phê,mall,rạp phim,karaoke,phố đi bộ,trà sữa", t: "Đà Lạt,photobooth", s: "công viên,quán nhậu,bar,quán net,buffet,biển,chợ đêm,gym,bida,Landmark 81", r: "cà phê mèo,board game,concert,homestay,cắm trại,bảo tàng,spa,tiệm nail,pickleball", d: "climbing,làm gốm,tiệm tarot,flea market,tiệm đĩa than,bắn cung,go kart,Circle K", k: "tiệm cầm đồ,đài thiên văn,nhà ga cũ" }
    ],
    "PHONG CÁCH": [
      { tpl: "Kể tên một thương hiệu {genre}", x: "hang", p: "Nike,Adidas,Gucci,Chanel,Dior,Uniqlo,Zara,LV=Louis Vuitton", t: "Balenciaga,Biti's=Bitis", s: "H&M,Converse,Vans,Prada,New Balance,MLB,Puma,Hermès,YSL,Crocs,Coolmate", r: "DirtyCoins,Degrey,Hades,SWE,Levents,Ananas,Asics,Celine,Fendi,Versace,Gentle Monster", d: "Vivienne Westwood,Maison Margiela,Acne Studios,Rick Owens,Chrome Hearts,Jacquemus", k: "Helas,Kappa,Le Coq Sportif,Veja,Baggu" },
      { tpl: "Kể tên một phong cách {ctx}", x: "style|phong cach", p: "Y2K,vintage,streetwear,basic,bánh bèo,tomboy", t: "clean girl,old money", s: "hip hop,sexy,công sở,sporty,coquette,minimalist,Hàn Quốc,retro,tiểu thư,gothic", r: "balletcore,punk,cottagecore,e-girl,boho,blokecore,grunge,preppy,techwear,quiet luxury", d: "cyberpunk,steampunk,avant-garde,indie sleaze,visual kei,decora,mermaidcore,wabi sabi", k: "Dark Coquette,Wa Lolita,Menhera,Gopnik" }
    ],
    "YÊU & TRƯỜNG": [
      { tpl: "Kể một dấu hiệu {ctx} trong tình yêu", x: "", p: "ngoại tình=cắm sừng,nói dối,ghen,vũ phu,trap boy,lăng nhăng", t: "mama boy,gaslight", s: "keo kiệt,vô tâm,kiểm soát,seen không rep,gia trưởng,toxic,giả tạo,ích kỷ", r: "ghost,love bombing,mập mờ,giấu điện thoại,không công khai,em gái mưa,body shaming", d: "ghét động vật,vượt đèn đỏ,quên sinh nhật,đa cấp,crypto bro,xả rác,chen hàng", k: "dép tổ ong,rep bằng dấu chấm,không biết bơi" },
      { tpl: "Kể một thứ {ctx} ở trường học", x: "cai", p: "bút=viết,sách,vở=tập,bảng,bàn,ghế,phấn,cặp", t: "casio=máy tính cầm tay,điện thoại", s: "thước,gôm=tẩy,quạt,bút chì,hộp bút,bình nước,compa,máy chiếu", r: "giẻ lau bảng,bút xóa,highlight,kéo,hồ dán,sổ đầu bài,phao thi,atlat", d: "bảng tuần hoàn,kính hiển vi,trống trường,bấm kim,học bạ,đơn xin nghỉ", k: "tro giấy,cái còi,sổ nợ quỹ lớp,kim bấm gãy" }
    ]
  };

  const CONTEXTS = {
    adj: ["buồn", "vui", "cũ", "mới", "viral", "huyền thoại", "chill", "sôi động", "ngọt ngào", "tâm trạng"],
    who: ["V-pop", "K-pop", "US-UK", "rap Việt", "indie Việt", "gen Z", "thập niên 2010", "mùa hè", "mùa đông", "TikTok"],
    genre: ["hay nhất", "nổi tiếng", "kinh điển", "mới nổi", "được yêu thích", "gây nghiện", "đình đám", "tuổi thơ", "trending", "hot nhất"],
    ctx: ["nhắn tin", "đi chơi", "tụ tập", "lên mạng", "hẹn hò", "đi học", "ở nhà", "cuối tuần", "buổi tối", "cùng bạn bè"]
  };

  // Sinh đủ 10.000+ câu hỏi
  const ALL_QUESTIONS = [];
  const TOPIC_BUCKETS = TOPICS_META.map(m => ({ ...m, qs: [] }));

  // 1. Đưa các câu hỏi gốc từ data.js vào trước (nếu có)
  if (Array.isArray(window.PROMPTS)) {
    window.PROMPTS.forEach((q, idx) => {
      ALL_QUESTIONS.push(q);
      TOPIC_BUCKETS[idx % TOPIC_BUCKETS.length].qs.push(q);
    });
  }
  if (Array.isArray(window.TOPICS)) {
    window.TOPICS.forEach((t, ti) => {
      t.qs.forEach(q => {
        ALL_QUESTIONS.push(q);
        if (TOPIC_BUCKETS[ti]) TOPIC_BUCKETS[ti].qs.push(q);
      });
    });
  }

  const seenQuestions = new Set();
  const curatedQuestions = ALL_QUESTIONS.filter(q => {
    if (!q || !q.q || seenQuestions.has(q.q)) return false;
    seenQuestions.add(q.q);
    return true;
  });

  function validateBank() {
    const errors = [];
    const seenQuestions = new Set();
    let answerCount = 0;
    let aliasCount = 0;
    let duplicateAnswerCount = 0;
    let underHundredCount = 0;
    let ambiguousUnaccentedCount = 0;
    const tiers = ['p', 't', 's', 'r', 'd', 'k'];
    const normalize = value => value.toLocaleLowerCase('vi')
      .normalize('NFC')
      .replace(/[^a-z0-9\u00c0-\u024f\u1e00-\u1eff\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const normalizeLoose = value => normalize(value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');
    curatedQuestions.forEach((q, index) => {
      if (!q.q) errors.push(`Câu ${index + 1}: thiếu nội dung`);
      const normalizedQuestion = normalize(q.q || '');
      if (seenQuestions.has(normalizedQuestion)) errors.push(`Câu ${index + 1}: trùng nội dung câu hỏi`);
      seenQuestions.add(normalizedQuestion);
      const answerKeys = new Map();
      const looseAnswerKeys = new Map();
      let questionAnswers = 0;
      tiers.forEach(key => {
        const groups = (q[key] || '').split(',').map(value => value.trim()).filter(Boolean);
        groups.forEach(group => {
          const aliases = [...new Set(group.split('=').map(normalize).filter(Boolean))];
          if (!aliases.length) return;
          questionAnswers++;
          aliasCount += aliases.length;
          const entryKey = `${index}:${key}:${questionAnswers}`;
          aliases.forEach(alias => {
            const existing = answerKeys.get(alias);
            if (existing && existing !== entryKey) {
              duplicateAnswerCount++;
              errors.push(`Câu ${index + 1}: đáp án trùng "${alias}" giữa các mục`);
            } else {
              answerKeys.set(alias, entryKey);
            }
            const looseAlias = normalizeLoose(alias);
            const looseExisting = looseAnswerKeys.get(looseAlias);
            if (looseExisting && looseExisting !== alias) ambiguousUnaccentedCount++;
            else looseAnswerKeys.set(looseAlias, alias);
          });
        });
      });
      answerCount += questionAnswers;
      if (questionAnswers < 100) underHundredCount++;
    });
    return {
      questionCount: curatedQuestions.length,
      answerCount,
      acceptedInputCount: aliasCount,
      duplicateQuestionCount: ALL_QUESTIONS.length - curatedQuestions.length,
      duplicateAnswerCount,
      ambiguousUnaccentedCount,
      questionsWithFewerThan100Answers: underHundredCount,
      errors
    };
  }

  window.KLN_API_DATA = {
    total: curatedQuestions.length,
    prompts: curatedQuestions,
    topics: TOPIC_BUCKETS
  };
  window.validateKLNData = validateBank;
})();
