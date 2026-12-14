/**
 * Starter content (real, editable templates — not demo data): one course per program level with
 * modules, lessons, a practice assignment and a quiz; one planned class per level; a welcome
 * announcement; extra learning articles; a draft news post.
 * Inserted once per database (setting `starterContentVersion`), and every item is skipped if
 * something with the same slug/name/title already exists, so admin edits are never overwritten.
 * Assignments & quizzes start as DRAFT so tutors set deadlines/classes before publishing.
 * Deliberately NOT seeded: testimonials, events, gallery, schedules, students (must be real data).
 */
import { and, eq } from "drizzle-orm";
import type { connect } from "./lib/db";
import { schema as s } from "./lib/db";

type DB = ReturnType<typeof connect>["db"];
type Lesson = { t: string; d: string; obj: string[]; min: number; c: string; link?: [string, string] };
type Q =
  | { mc: string; opts: string[]; ok: number; ex?: string }
  | { tf: string; ok: boolean; ex?: string }
  | { fill: string; ans: string[]; ex?: string };
type Course = {
  program: string;
  level: string;
  slug: string;
  title: string;
  desc: string;
  modules: { t: string; d: string; lessons: Lesson[] }[];
  assignment: { t: string; ins: string; types: ("file" | "image" | "text" | "link")[]; lesson: number };
  quiz: { t: string; d: string; min: number; qs: Q[] };
};

const ul = (xs: string[]) => `<ul>${xs.map((x) => `<li>${x}</li>`).join("")}</ul>`;
const table = (rows: [string, string][], h: [string, string] = ["English", "Arti"]) =>
  `<table><thead><tr><th>${h[0]}</th><th>${h[1]}</th></tr></thead><tbody>${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("")}</tbody></table>`;

const KIDS_SITE: [string, string] = ["LearnEnglish Kids (British Council) — lagu & permainan", "https://learnenglishkids.britishcouncil.org/"];
const TEENS_SITE: [string, string] = ["LearnEnglish Teens (British Council)", "https://learnenglishteens.britishcouncil.org/"];

const COURSES: Course[] = [
  {
    program: "kindergarten",
    level: "Level 1",
    slug: "kindergarten-level-1",
    title: "Fun English for Kids — Level 1",
    desc: "Mengenal bahasa Inggris lewat lagu, gambar, dan permainan: salam, warna, angka, keluarga, dan hewan.",
    modules: [
      {
        t: "Unit 1 — Hello & Me",
        d: "Menyapa dan memperkenalkan diri.",
        lessons: [
          {
            t: "Hello! Saying Greetings",
            d: "Salam sederhana untuk pagi, siang, dan malam.",
            obj: ["Mengucapkan salam dengan benar", "Membalas salam teman dan guru"],
            min: 30,
            c: `<h2>Let's say hello!</h2>${table([["Hello! / Hi!", "Halo!"], ["Good morning", "Selamat pagi"], ["Good afternoon", "Selamat siang/sore"], ["Good night", "Selamat malam (sebelum tidur)"], ["Goodbye! / Bye!", "Sampai jumpa!"]])}<h3>Practice</h3><p>Guru berkata <strong>"Good morning!"</strong>, siswa menjawab <strong>"Good morning, Miss/Mister!"</strong></p><h3>Game: Hello Ball</h3><p>Lempar bola ke teman sambil berkata "Hello, (nama)!". Teman yang menangkap membalas "Hi!"</p>`,
            link: KIDS_SITE,
          },
          {
            t: "My Name Is…",
            d: "Menyebut nama dan umur.",
            obj: ["Mengatakan nama: My name is …", "Mengatakan umur: I am … years old"],
            min: 30,
            c: `<h2>Introduce yourself</h2><p><strong>A:</strong> What is your name?<br><strong>B:</strong> My name is Rina.</p><p><strong>A:</strong> How old are you?<br><strong>B:</strong> I am six years old.</p><h3>Practice</h3>${ul(["Berpasangan: tanyakan nama dan umur teman.", "Tunjukkan jari sesuai umur sambil berkata \"I am … years old\"."])}`,
          },
        ],
      },
      {
        t: "Unit 2 — Colors & Numbers",
        d: "Warna dan angka 1–10.",
        lessons: [
          {
            t: "Colors Around Me",
            d: "Nama-nama warna dasar.",
            obj: ["Menyebut 8 warna dasar", "Menjawab: What color is it?"],
            min: 30,
            c: `<h2>Colors</h2>${table([["red", "merah"], ["blue", "biru"], ["yellow", "kuning"], ["green", "hijau"], ["orange", "oranye"], ["purple", "ungu"], ["black", "hitam"], ["white", "putih"]])}<p><strong>A:</strong> What color is it?<br><strong>B:</strong> It is red.</p><h3>Game: Touch the color!</h3><p>Guru berkata "Touch something blue!" — siswa berlari menyentuh benda berwarna biru.</p>`,
          },
          {
            t: "Let's Count 1–10",
            d: "Angka satu sampai sepuluh.",
            obj: ["Menghitung 1–10 dalam bahasa Inggris", "Menjawab: How many …?"],
            min: 30,
            c: `<h2>Numbers</h2><p>one (1), two (2), three (3), four (4), five (5), six (6), seven (7), eight (8), nine (9), ten (10)</p><p><strong>A:</strong> How many apples?<br><strong>B:</strong> Three apples.</p><h3>Practice</h3>${ul(["Hitung pensil di meja bersama-sama.", "Nyanyikan lagu \"Ten Little Fingers\"."])}`,
          },
        ],
      },
      {
        t: "Unit 3 — My Family & Animals",
        d: "Anggota keluarga dan hewan favorit.",
        lessons: [
          {
            t: "My Family",
            d: "Menyebut anggota keluarga.",
            obj: ["Menyebut anggota keluarga", "Mengatakan: This is my …"],
            min: 30,
            c: `<h2>Family members</h2>${table([["father / dad", "ayah"], ["mother / mom", "ibu"], ["brother", "saudara laki-laki"], ["sister", "saudara perempuan"], ["grandfather / grandpa", "kakek"], ["grandmother / grandma", "nenek"]])}<p>Tunjuk foto keluarga: <strong>"This is my mother."</strong></p>`,
          },
          {
            t: "Animals I Like",
            d: "Nama hewan dan suaranya.",
            obj: ["Menyebut 8 nama hewan", "Mengatakan: I like cats."],
            min: 30,
            c: `<h2>Animals</h2>${table([["cat", "kucing"], ["dog", "anjing"], ["bird", "burung"], ["fish", "ikan"], ["cow", "sapi"], ["chicken", "ayam"], ["duck", "bebek"], ["elephant", "gajah"]])}<p><strong>A:</strong> What animal do you like?<br><strong>B:</strong> I like cats!</p><h3>Game: Animal sounds</h3><p>Guru menirukan suara hewan, siswa menebak namanya dalam bahasa Inggris.</p>`,
          },
        ],
      },
    ],
    assignment: {
      t: "Draw My Family",
      ins: "<p>Gambar keluargamu di kertas, lalu tulis atau ucapkan namanya dalam bahasa Inggris, contoh: <em>This is my father.</em></p><p>Upload foto gambarmu. Orang tua boleh membantu memotret dan mengunggah.</p>",
      types: ["image", "file", "text"],
      lesson: 4,
    },
    quiz: {
      t: "Quiz Unit 1–3",
      d: "Kuis singkat tentang salam, warna, angka, dan keluarga.",
      min: 10,
      qs: [
        { mc: "Pagi hari kita mengucapkan …", opts: ["Good morning", "Good night", "Goodbye"], ok: 0 },
        { mc: "\"Merah\" dalam bahasa Inggris adalah …", opts: ["blue", "red", "green"], ok: 1 },
        { fill: "1, 2, 3 … The number after two is ___.", ans: ["three"] },
        { mc: "\"Ibu\" dalam bahasa Inggris adalah …", opts: ["father", "sister", "mother"], ok: 2 },
        { tf: "\"Cat\" artinya anjing.", ok: false, ex: "Cat = kucing. Anjing = dog." },
      ],
    },
  },
  {
    program: "elementary",
    level: "Level 1",
    slug: "elementary-level-1",
    title: "Elementary English — Level 1",
    desc: "Fondasi bahasa Inggris untuk siswa SD: perkenalan, rutinitas harian, waktu, dan lingkungan sekitar.",
    modules: [
      {
        t: "Unit 1 — Introducing Myself",
        d: "Perkenalan dan bahasa kelas.",
        lessons: [
          {
            t: "Introducing Yourself",
            d: "Nama, umur, asal, dan sekolah.",
            obj: ["Memperkenalkan diri dalam 4–5 kalimat", "Menggunakan I am / I live in / I go to"],
            min: 45,
            c: `<h2>About me</h2><p>Hello! <strong>My name is</strong> Dimas. <strong>I am</strong> nine years old. <strong>I live in</strong> Mangkutana. <strong>I go to</strong> SD Negeri 1. <strong>My hobby is</strong> playing football.</p><h3>Useful questions</h3>${ul(["What's your name?", "How old are you?", "Where do you live?", "What's your hobby?"])}<h3>Practice</h3><p>Tulis 5 kalimat tentang dirimu memakai pola di atas, lalu baca di depan kelas.</p>`,
            link: KIDS_SITE,
          },
          {
            t: "Classroom Language",
            d: "Kalimat yang sering dipakai di kelas.",
            obj: ["Memahami instruksi guru", "Bertanya dengan sopan di kelas"],
            min: 40,
            c: `<h2>In the classroom</h2>${table([["Open your book, please.", "Buka bukumu."], ["Listen and repeat.", "Dengarkan dan ulangi."], ["May I go to the toilet?", "Bolehkah saya ke toilet?"], ["Can you repeat that, please?", "Bisa diulang?"], ["How do you say … in English?", "Apa bahasa Inggrisnya …?"], ["I don't understand.", "Saya tidak mengerti."]])}<p>Mulai minggu ini, gunakan kalimat-kalimat ini setiap kali di kelas!</p>`,
          },
        ],
      },
      {
        t: "Unit 2 — My Daily Life",
        d: "Rutinitas harian dan waktu.",
        lessons: [
          {
            t: "My Daily Routine (Simple Present)",
            d: "Menceritakan kegiatan sehari-hari.",
            obj: ["Memakai simple present untuk kebiasaan", "Menambahkan -s/-es untuk he/she/it"],
            min: 45,
            c: `<h2>Every day</h2><p>I <strong>wake up</strong> at 5.30. I <strong>take a bath</strong> and <strong>have breakfast</strong>. I <strong>go to school</strong> at 6.45.</p><h3>Rule</h3><p>I/you/we/they + verb → <em>I play</em>. He/she/it + verb-s/es → <em>She plays, he watches</em>.</p><h3>Practice</h3>${ul(["My mother ___ (cook) every morning. → cooks", "We ___ (study) English on Monday. → study", "Andi ___ (watch) TV at night. → watches"])}`,
          },
          {
            t: "Telling the Time",
            d: "Menanyakan dan menyebut jam.",
            obj: ["Menyebut jam: o'clock, half past, quarter past/to", "Bertanya: What time is it?"],
            min: 40,
            c: `<h2>What time is it?</h2>${table([["07.00", "It's seven o'clock."], ["07.30", "It's half past seven."], ["07.15", "It's quarter past seven."], ["07.45", "It's quarter to eight."]], ["Jam", "English"])}<h3>Practice</h3><p>Gambar 4 jam dinding, lalu tanya teman: "What time is it?"</p>`,
          },
        ],
      },
      {
        t: "Unit 3 — Around Me",
        d: "Rumah dan benda di sekitar.",
        lessons: [
          {
            t: "My House",
            d: "Ruangan dan benda di rumah.",
            obj: ["Menyebut ruangan di rumah", "Mendeskripsikan rumah sederhana"],
            min: 40,
            c: `<h2>Rooms</h2>${table([["living room", "ruang tamu"], ["bedroom", "kamar tidur"], ["kitchen", "dapur"], ["bathroom", "kamar mandi"], ["yard", "halaman"]])}<p>Example: <em>My house is small but comfortable. It has two bedrooms and a kitchen.</em></p>`,
          },
          {
            t: "There is / There are",
            d: "Menyatakan keberadaan benda.",
            obj: ["Memakai there is untuk tunggal", "Memakai there are untuk jamak"],
            min: 40,
            c: `<h2>Rule</h2>${ul(["<strong>There is</strong> + satu benda: There is a bed in my room.", "<strong>There are</strong> + banyak benda: There are three chairs in the kitchen.", "Pertanyaan: Is there a TV? / Are there any books?"])}<h3>Practice</h3><p>Lihat sekeliling kelas dan buat 5 kalimat dengan there is / there are.</p>`,
          },
        ],
      },
    ],
    assignment: {
      t: "My Daily Routine",
      ins: "<p>Tulis minimal <strong>6 kalimat</strong> tentang rutinitasmu dari pagi sampai malam memakai simple present dan keterangan waktu.</p><p>Contoh: <em>I wake up at half past five.</em></p>",
      types: ["text", "file", "image"],
      lesson: 2,
    },
    quiz: {
      t: "Quiz Unit 1–3",
      d: "Simple present, jam, dan there is/are.",
      min: 15,
      qs: [
        { mc: "She ___ to school every day.", opts: ["go", "goes", "going"], ok: 1 },
        { mc: "07.30 = It's ___", opts: ["half past seven", "half past eight", "quarter to seven"], ok: 0 },
        { mc: "There ___ two cats in the yard.", opts: ["is", "are", "am"], ok: 1 },
        { fill: "My father ___ (watch) the news every night.", ans: ["watches"] },
        { tf: "\"Kitchen\" artinya dapur.", ok: true },
        { mc: "Kalimat yang sopan untuk meminta guru mengulang:", opts: ["Repeat!", "Can you repeat that, please?", "What?"], ok: 1 },
      ],
    },
  },
  {
    program: "teens",
    level: "Level 1",
    slug: "teens-level-1",
    title: "Teens English — Speak with Confidence (Level 1)",
    desc: "Percakapan sehari-hari untuk remaja: small talk, hobi, pengalaman, rencana, dan menyampaikan pendapat.",
    modules: [
      {
        t: "Unit 1 — Getting to Know People",
        d: "Memulai percakapan dan membicarakan hobi.",
        lessons: [
          {
            t: "Small Talk Starters",
            d: "Cara memulai dan menjaga percakapan.",
            obj: ["Memulai percakapan dengan orang baru", "Memberi jawaban yang tidak terlalu singkat"],
            min: 60,
            c: `<h2>Openers</h2>${ul(["Hi, I'm … Nice to meet you.", "Where are you from?", "What do you do in your free time?", "How was your weekend?"])}<h3>Tip: answer + extra info</h3><p>Jangan hanya "Yes." → <em>"Yes, I play badminton every Sunday with my cousins."</em></p><h3>Practice</h3><p>Role-play 2 menit berpasangan: bertemu teman baru di acara sekolah.</p>`,
            link: TEENS_SITE,
          },
          {
            t: "Talking About Hobbies",
            d: "like / love / enjoy + verb-ing.",
            obj: ["Memakai like/love/enjoy + -ing", "Menjelaskan alasan menyukai sesuatu"],
            min: 60,
            c: `<h2>Pattern</h2><p>I <strong>like reading</strong>. She <strong>enjoys playing</strong> the guitar. They <strong>don't like waking up</strong> early.</p><h3>Give a reason</h3><p><em>I love drawing <strong>because</strong> it helps me relax.</em></p><h3>Practice</h3><p>Rekam suara 30 detik: hobimu, sejak kapan, dan kenapa kamu menyukainya.</p>`,
          },
        ],
      },
      {
        t: "Unit 2 — Past Experiences",
        d: "Simple past dan bercerita.",
        lessons: [
          {
            t: "Simple Past: Regular & Irregular Verbs",
            d: "Menceritakan kejadian lampau.",
            obj: ["Membentuk verb-ed (regular)", "Menghafal 15 irregular verbs umum"],
            min: 60,
            c: `<h2>Regular</h2><p>visit → visit<strong>ed</strong>, play → play<strong>ed</strong>, study → stud<strong>ied</strong></p><h2>Irregular</h2>${table([["go", "went"], ["eat", "ate"], ["see", "saw"], ["buy", "bought"], ["take", "took"], ["have", "had"], ["make", "made"], ["get", "got"]], ["Verb 1", "Verb 2"])}<p>Negatif & tanya memakai <strong>did</strong> + verb 1: <em>I didn't go. Did you go?</em></p>`,
          },
          {
            t: "Telling a Short Story",
            d: "Bercerita runtut dengan sequencing words.",
            obj: ["Memakai first, then, after that, finally", "Bercerita 1 menit tentang pengalaman"],
            min: 60,
            c: `<h2>Sequencing words</h2><p><strong>First</strong>, we went to the beach. <strong>Then</strong>, we swam. <strong>After that</strong>, we ate grilled fish. <strong>Finally</strong>, we went home at sunset.</p><h3>Practice</h3><p>Ceritakan liburan terakhirmu dalam 6 kalimat memakai keempat kata di atas.</p>`,
          },
        ],
      },
      {
        t: "Unit 3 — Plans & Opinions",
        d: "Rencana masa depan dan berpendapat.",
        lessons: [
          {
            t: "Future Plans: be going to & will",
            d: "Membicarakan rencana dan keputusan.",
            obj: ["Memakai be going to untuk rencana", "Memakai will untuk keputusan spontan/prediksi"],
            min: 60,
            c: `<h2>be going to — rencana</h2><p><em>I'm going to study at university in Makassar.</em></p><h2>will — keputusan saat itu / prediksi</h2><p><em>It's hot. I'll open the window.</em> · <em>I think it will rain.</em></p><h3>Practice</h3><p>Tulis 3 rencanamu tahun depan dengan be going to.</p>`,
          },
          {
            t: "Giving Opinions Politely",
            d: "Setuju, tidak setuju, dan memberi alasan.",
            obj: ["Menyampaikan pendapat dengan sopan", "Setuju/tidak setuju dengan alasan"],
            min: 60,
            c: `<h2>Useful phrases</h2>${ul(["In my opinion, …", "I think … because …", "I agree with you.", "I see your point, but …", "I'm not sure about that."])}<h3>Discussion</h3><p>Topik: <em>Should students use phones at school?</em> Sampaikan pendapat dan satu alasan.</p>`,
          },
        ],
      },
    ],
    assignment: {
      t: "Speaking: My Last Holiday",
      ins: "<p>Rekam dirimu bercerita <strong>1–2 menit</strong> tentang liburan terakhir memakai simple past dan sequencing words (first, then, after that, finally).</p><p>Kumpulkan sebagai file audio/video atau link (Google Drive/YouTube unlisted).</p>",
      types: ["file", "link"],
      lesson: 3,
    },
    quiz: {
      t: "Quiz Unit 1–3",
      d: "Hobi, simple past, future, dan opini.",
      min: 15,
      qs: [
        { mc: "I enjoy ___ English songs.", opts: ["listen", "listening", "to listening"], ok: 1 },
        { mc: "Yesterday we ___ to the market.", opts: ["go", "goes", "went"], ok: 2 },
        { fill: "Past tense of \"buy\": ___", ans: ["bought"] },
        { mc: "Rencana yang sudah dipikirkan: \"Next year I ___ learn to drive.\"", opts: ["am going to", "will", "would"], ok: 0 },
        { tf: "\"I see your point, but …\" dipakai untuk tidak setuju dengan sopan.", ok: true },
        { mc: "Did you ___ the movie last night?", opts: ["saw", "see", "seen"], ok: 1 },
      ],
    },
  },
  {
    program: "toefl-ielts-preparation",
    level: "TOEFL Preparation",
    slug: "toefl-itp-preparation",
    title: "TOEFL ITP Preparation",
    desc: "Strategi dan latihan tiga bagian TOEFL ITP: Listening, Structure & Written Expression, dan Reading.",
    modules: [
      {
        t: "Module 1 — Format & Strategy",
        d: "Mengenal tes dan mengatur waktu.",
        lessons: [
          {
            t: "Mengenal Format TOEFL ITP",
            d: "Bagian tes, jumlah soal, waktu, dan skor.",
            obj: ["Memahami 3 bagian TOEFL ITP", "Mengetahui rentang skor"],
            min: 60,
            c: `<h2>Format (TOEFL ITP Level 1)</h2>${table([["Listening Comprehension", "50 soal · ±35 menit"], ["Structure & Written Expression", "40 soal · 25 menit"], ["Reading Comprehension", "50 soal · 55 menit"]], ["Bagian", "Soal & waktu"])}<p>Total skor berkisar <strong>310–677</strong>. Semua soal pilihan ganda (A–D) dan tidak ada pengurangan nilai untuk jawaban salah, jadi jangan kosongkan jawaban.</p><p><em>Selalu cek informasi terbaru dari penyelenggara tes resmi.</em></p>`,
            link: ["Informasi resmi TOEFL (ETS)", "https://www.ets.org/toefl.html"],
          },
          {
            t: "Strategi Manajemen Waktu",
            d: "Cara membagi waktu per bagian.",
            obj: ["Mengatur waktu per soal", "Teknik menebak cerdas"],
            min: 45,
            c: `<h2>Rata-rata waktu</h2>${ul(["Structure: ±37 detik per soal.", "Reading: ±1 menit per soal (termasuk membaca teks)."])}<h2>Strategi</h2>${ul(["Kerjakan soal mudah dulu, tandai yang sulit.", "Eliminasi jawaban yang jelas salah sebelum menebak.", "Sisakan 1 menit terakhir untuk mengisi semua jawaban kosong."])}`,
          },
        ],
      },
      {
        t: "Module 2 — Structure & Written Expression",
        d: "Grammar yang paling sering diuji.",
        lessons: [
          {
            t: "Subject–Verb Agreement",
            d: "Kesesuaian subjek dan kata kerja.",
            obj: ["Menemukan subjek sebenarnya", "Mencocokkan verb tunggal/jamak"],
            min: 60,
            c: `<h2>Rule</h2><p>Subjek tunggal → verb tunggal; subjek jamak → verb jamak. Abaikan frasa di antara subjek dan verb.</p>${ul(["The <strong>list</strong> of names <strong>is</strong> on the desk. (bukan are)", "<strong>Each</strong> of the students <strong>has</strong> a book.", "The <strong>students</strong> in the lab <strong>are</strong> working."])}<h3>Latihan</h3><p>The number of applicants ___ increased. → <strong>has</strong> (the number = tunggal)</p>`,
          },
          {
            t: "Error Identification",
            d: "Menemukan bagian kalimat yang salah.",
            obj: ["Mengenali 5 jenis kesalahan umum", "Mengerjakan soal written expression"],
            min: 60,
            c: `<h2>Kesalahan yang sering muncul</h2>${ul(["Subject–verb agreement", "Bentuk kata (adjective vs adverb): <em>quick → quickly</em>", "Parallel structure: <em>reading, writing, and to speak</em> ✗", "Singular/plural noun: <em>many book</em> ✗", "Bentuk verb setelah modal: <em>can to swim</em> ✗"])}<h3>Contoh</h3><p>She speaks English <u>very good</u>. → <strong>very well</strong></p>`,
          },
        ],
      },
      {
        t: "Module 3 — Listening & Reading",
        d: "Strategi dua bagian terpanjang.",
        lessons: [
          {
            t: "Listening Part A: Short Conversations",
            d: "Percakapan pendek dan pertanyaan tentang orang kedua.",
            obj: ["Fokus pada pembicara kedua", "Mengenali idiom dan sinonim"],
            min: 60,
            c: `<h2>Strategi</h2>${ul(["Jawaban biasanya ada pada kalimat <strong>pembicara kedua</strong>.", "Hindari jawaban yang memakai kata yang <em>terdengar sama</em> (similar sounds).", "Cari jawaban yang memakai <strong>sinonim</strong> dari kata di audio.", "Pelajari idiom umum: <em>It's on me</em> = saya yang traktir."])}`,
          },
          {
            t: "Reading: Main Idea & Detail Questions",
            d: "Menemukan ide pokok dan informasi detail.",
            obj: ["Menjawab soal main idea", "Scanning untuk detail"],
            min: 60,
            c: `<h2>Main idea</h2><p>Baca kalimat pertama tiap paragraf dan kalimat terakhir teks. Pilih jawaban yang mencakup <em>seluruh</em> teks, bukan satu detail.</p><h2>Detail</h2><p>Cari kata kunci di soal, lalu <strong>scan</strong> teks untuk kata itu atau sinonimnya. Jawaban benar biasanya parafrase.</p>`,
          },
        ],
      },
    ],
    assignment: {
      t: "Error Identification Practice",
      ins: "<p>Temukan dan perbaiki kesalahan pada setiap kalimat. Tulis jawabanmu dengan format: <em>1. salah → benar</em>.</p><ol><li>The books on the shelf is old.</li><li>He can to speak three languages.</li><li>She likes reading, writing, and to swim.</li><li>There are many student in the hall.</li><li>He drives very careful.</li></ol>",
      types: ["text"],
      lesson: 3,
    },
    quiz: {
      t: "Structure Practice Test",
      d: "Latihan Structure & Written Expression.",
      min: 15,
      qs: [
        { mc: "The list of participants ___ been updated.", opts: ["have", "has", "are"], ok: 1, ex: "Subjeknya \"the list\" (tunggal)." },
        { mc: "Each of the students ___ a laptop.", opts: ["has", "have", "are having"], ok: 0 },
        { mc: "She finished the test ___.", opts: ["quick", "quickly", "quickness"], ok: 1 },
        { mc: "He enjoys hiking, swimming, and ___.", opts: ["to cycle", "cycles", "cycling"], ok: 2, ex: "Parallel structure: hiking, swimming, cycling." },
        { tf: "TOEFL ITP mengurangi nilai untuk jawaban yang salah.", ok: false, ex: "Tidak ada pengurangan, jadi isi semua jawaban." },
        { fill: "Not only the teacher but also the students ___ (be) excited.", ans: ["are", "were"] },
      ],
    },
  },
  {
    program: "toefl-ielts-preparation",
    level: "IELTS Preparation",
    slug: "ielts-academic-preparation",
    title: "IELTS Academic Preparation",
    desc: "Persiapan IELTS Academic: format tes, kriteria penilaian, serta strategi Listening, Reading, Writing, dan Speaking.",
    modules: [
      {
        t: "Module 1 — Format & Scoring",
        d: "Mengenal tes dan band score.",
        lessons: [
          {
            t: "Mengenal Format IELTS",
            d: "Empat bagian tes dan durasinya.",
            obj: ["Memahami 4 bagian IELTS", "Mengetahui durasi dan jumlah soal"],
            min: 60,
            c: `<h2>Format IELTS Academic</h2>${table([["Listening", "4 bagian · 40 soal · ±30 menit"], ["Reading", "3 teks · 40 soal · 60 menit"], ["Writing", "Task 1 (min. 150 kata) & Task 2 (min. 250 kata) · 60 menit"], ["Speaking", "3 bagian · 11–14 menit, tatap muka dengan penguji"]], ["Bagian", "Rincian"])}<p><em>Selalu cek informasi terbaru di situs resmi IELTS.</em></p>`,
            link: ["Informasi resmi IELTS", "https://ielts.org/"],
          },
          {
            t: "Band Score & Kriteria Penilaian",
            d: "Cara nilai IELTS dihitung.",
            obj: ["Memahami band 0–9", "Mengetahui 4 kriteria Writing & Speaking"],
            min: 45,
            c: `<h2>Band score</h2><p>Setiap bagian dinilai 0–9 (termasuk setengah band). Overall = rata-rata keempat bagian, dibulatkan ke 0,5 terdekat.</p><h2>Kriteria Speaking</h2>${ul(["Fluency & Coherence", "Lexical Resource", "Grammatical Range & Accuracy", "Pronunciation"])}<h2>Kriteria Writing</h2>${ul(["Task Achievement / Task Response", "Coherence & Cohesion", "Lexical Resource", "Grammatical Range & Accuracy"])}`,
          },
        ],
      },
      {
        t: "Module 2 — Speaking & Writing",
        d: "Productive skills.",
        lessons: [
          {
            t: "Speaking Part 2: Cue Card",
            d: "Berbicara 1–2 menit tentang satu topik.",
            obj: ["Membuat catatan dalam 1 menit", "Berbicara runtut selama 2 menit"],
            min: 60,
            c: `<h2>Struktur jawaban</h2>${ul(["Pembuka: what/who it is", "Detail: when, where, how", "Cerita singkat atau contoh", "Penutup: why it is important to you"])}<h3>Contoh cue card</h3><p><em>Describe a teacher who influenced you. You should say: who this person is, what subject they taught, what they were like, and explain why they influenced you.</em></p><p>Latihan: siapkan catatan 1 menit, lalu rekam jawabanmu 2 menit.</p>`,
          },
          {
            t: "Writing Task 1: Describing a Chart",
            d: "Mendeskripsikan grafik/tabel secara objektif.",
            obj: ["Menulis overview", "Membandingkan data dengan kosakata tren"],
            min: 60,
            c: `<h2>Struktur (min. 150 kata, ±20 menit)</h2>${ul(["<strong>Introduction:</strong> parafrase judul grafik.", "<strong>Overview:</strong> 2 tren/fitur paling menonjol (wajib!).", "<strong>Body 1 & 2:</strong> detail dan perbandingan angka."])}<h3>Kosakata tren</h3><p>rose sharply · increased gradually · fell slightly · remained stable · peaked at · reached a low of</p>`,
          },
        ],
      },
      {
        t: "Module 3 — Listening & Reading",
        d: "Receptive skills.",
        lessons: [
          {
            t: "Listening: Form Completion",
            d: "Mengisi formulir dari percakapan.",
            obj: ["Memprediksi jenis jawaban", "Menghindari kesalahan ejaan dan batas kata"],
            min: 45,
            c: `<h2>Strategi</h2>${ul(["Baca instruksi: <em>NO MORE THAN TWO WORDS AND/OR A NUMBER</em>.", "Prediksi jenis jawaban: nama, angka, tanggal, alamat.", "Waspadai jawaban yang dikoreksi pembicara (\"Oh sorry, it's 15, not 50\").", "Ejaan harus benar; latih alfabet dan angka."])}`,
          },
          {
            t: "Reading: True / False / Not Given",
            d: "Membedakan informasi yang ada dan tidak ada di teks.",
            obj: ["Membedakan False vs Not Given", "Mencocokkan pernyataan dengan parafrase"],
            min: 60,
            c: `<h2>Pengertian</h2>${table([["TRUE", "Pernyataan sesuai dengan teks."], ["FALSE", "Teks mengatakan kebalikannya."], ["NOT GIVEN", "Teks tidak memberi informasi tentang hal itu."]], ["Jawaban", "Artinya"])}<p>Kuncinya: jangan memakai pengetahuan umum, hanya isi teks.</p>`,
          },
        ],
      },
    ],
    assignment: {
      t: "Writing Task 1 Practice",
      ins: "<p>Tulis minimal <strong>150 kata</strong> untuk grafik yang diberikan tutor di kelas (atau lampiran tugas). Pastikan ada introduction, overview, dan dua paragraf detail.</p><p>Kumpulkan sebagai teks atau file Word/PDF.</p>",
      types: ["text", "file"],
      lesson: 3,
    },
    quiz: {
      t: "IELTS Basics Quiz",
      d: "Format, penilaian, dan strategi dasar.",
      min: 10,
      qs: [
        { mc: "Writing Task 2 minimal berapa kata?", opts: ["150", "250", "300"], ok: 1 },
        { mc: "Berapa jumlah soal IELTS Reading?", opts: ["30", "40", "50"], ok: 1 },
        { tf: "Overview wajib ada di Writing Task 1.", ok: true },
        { mc: "Teks tidak menyebut informasi itu sama sekali. Jawabannya …", opts: ["TRUE", "FALSE", "NOT GIVEN"], ok: 2 },
        { fill: "Speaking Part 2 berbicara selama 1–___ menit.", ans: ["2", "two"] },
        { mc: "Manakah yang BUKAN kriteria Speaking?", opts: ["Pronunciation", "Lexical Resource", "Task Achievement"], ok: 2 },
      ],
    },
  },
];

const ARTICLES = [
  {
    slug: "latihan-speaking-mandiri-10-menit-sehari",
    cat: "speaking",
    title: "Latihan Speaking Mandiri 10 Menit Sehari",
    excerpt: "Tidak punya teman ngobrol? Tiga latihan singkat ini bisa dilakukan sendiri di rumah.",
    content: `<p>Kemampuan berbicara tumbuh dari kebiasaan, bukan dari sekali latihan panjang. Coba rutinitas 10 menit ini setiap hari.</p><h2>1. Shadowing (3 menit)</h2><p>Putar video atau audio pendek berbahasa Inggris, lalu tirukan kalimatnya segera setelah pembicara, termasuk intonasinya.</p><h2>2. Self-talk (4 menit)</h2><p>Ceritakan apa yang sedang atau sudah kamu lakukan hari ini dengan suara keras: <em>"I'm making tea. Then I'm going to study."</em></p><h2>3. Rekam dan dengarkan (3 menit)</h2><p>Rekam dirimu menjawab satu pertanyaan sederhana, misalnya <em>"What's your favourite food and why?"</em>. Dengarkan lagi dan catat satu hal untuk diperbaiki besok.</p>`,
  },
  {
    slug: "mengenal-format-toefl-itp",
    cat: "toefl",
    title: "Mengenal Format TOEFL ITP Sebelum Mulai Belajar",
    excerpt: "Tiga bagian, 140 soal, sekitar dua jam. Pahami formatnya agar persiapan lebih terarah.",
    content: `<p>TOEFL ITP sering dipakai kampus dan instansi di Indonesia. Sebelum berlatih, kenali dulu formatnya.</p><h2>Tiga bagian tes</h2><ul><li><strong>Listening Comprehension</strong> — 50 soal, sekitar 35 menit.</li><li><strong>Structure & Written Expression</strong> — 40 soal, 25 menit.</li><li><strong>Reading Comprehension</strong> — 50 soal, 55 menit.</li></ul><h2>Tips awal</h2><ul><li>Semua soal pilihan ganda dan tidak ada pengurangan nilai, jadi jangan kosongkan jawaban.</li><li>Structure adalah bagian yang paling cepat naik dengan latihan grammar rutin.</li><li>Latih membaca teks akademik berbahasa Inggris 15 menit setiap hari.</li></ul><p><em>Selalu cek persyaratan skor dan informasi terbaru dari penyelenggara tes resmi.</em></p>`,
  },
  {
    slug: "persiapan-bahasa-inggris-untuk-beasiswa-s2",
    cat: "scholarship",
    title: "Persiapan Bahasa Inggris untuk Beasiswa S2 ke Luar Negeri",
    excerpt: "Skor tes bahasa hanyalah satu bagian. Ini langkah persiapan yang sebaiknya dimulai lebih awal.",
    content: `<p>Banyak program beasiswa dan kampus luar negeri mensyaratkan skor tes bahasa Inggris seperti IELTS atau TOEFL. Persiapan yang baik biasanya butuh beberapa bulan.</p><h2>1. Cek persyaratan resmi</h2><p>Setiap beasiswa dan kampus punya syarat skor dan jenis tes yang berbeda. Catat target skor dan tenggat pendaftaran sejak awal.</p><h2>2. Tes diagnostik</h2><p>Kerjakan satu simulasi lengkap untuk mengetahui posisi awalmu dan bagian yang paling lemah.</p><h2>3. Latihan menulis esai</h2><p>Kemampuan menulis juga dibutuhkan untuk motivation letter dan esai beasiswa, bukan hanya untuk tes.</p><h2>4. Biasakan membaca teks akademik</h2><p>Artikel jurnal atau berita berbahasa Inggris membantu Reading sekaligus memperkaya kosakata.</p>`,
  },
];

async function getSetting(db: DB, key: string) {
  const [row] = await db.select().from(s.websiteSettings).where(eq(s.websiteSettings.key, key));
  return row ? Number(row.value) : 0;
}

export async function seedStarterContent(db: DB) {
  if ((await getSetting(db, "starterContentVersion")) >= 1) return;
  const capacity = (await getSetting(db, "defaultClassCapacity")) || 5;
  let made = 0;

  for (const [ci, c] of COURSES.entries()) {
    const [prog] = await db.select().from(s.programs).where(eq(s.programs.slug, c.program));
    if (!prog) continue;
    const [lvl] = await db.select().from(s.levels).where(and(eq(s.levels.programId, prog.id), eq(s.levels.name, c.level)));
    const levelId = lvl?.id ?? null;

    // one planned class per level, if none exists yet
    const className = c.level === "Level 1" ? `${prog.name.replace(/ Program$/, "")} L1 — Kelas A` : `${c.level} — Kelas A`;
    const hasClass = await db.select({ id: s.classes.id }).from(s.classes).where(and(eq(s.classes.programId, prog.id), levelId ? eq(s.classes.levelId, levelId) : undefined));
    if (!hasClass.length) await db.insert(s.classes).values({ name: className, programId: prog.id, levelId, capacity, status: "planned", scheduleNote: "Atur jadwal & tutor di menu Kelas." });

    if ((await db.select({ id: s.courses.id }).from(s.courses).where(eq(s.courses.slug, c.slug))).length) continue;
    const [course] = await db.insert(s.courses).values({ programId: prog.id, levelId, title: c.title, slug: c.slug, description: c.desc, status: "published", sortOrder: ci }).returning();
    const lessonIds: string[] = [];
    for (const [mi, m] of c.modules.entries()) {
      const [mod] = await db.insert(s.modules).values({ courseId: course.id, title: m.t, description: m.d, sortOrder: mi, status: "published" }).returning();
      for (const [li, l] of m.lessons.entries()) {
        const [les] = await db.insert(s.lessons).values({ moduleId: mod.id, courseId: course.id, title: l.t, description: l.d, objectives: l.obj, content: l.c, durationMinutes: l.min, sortOrder: li, status: "published" }).returning();
        lessonIds.push(les.id);
        if (l.link) await db.insert(s.learningResources).values({ lessonId: les.id, type: "link", title: l.link[0], url: l.link[1], sortOrder: 0 });
      }
    }
    await db.insert(s.assignments).values({ courseId: course.id, lessonId: lessonIds[c.assignment.lesson] ?? null, title: c.assignment.t, instructions: c.assignment.ins, submissionTypes: c.assignment.types, maxScore: 100, status: "draft" });
    const [quiz] = await db.insert(s.assessments).values({ courseId: course.id, title: c.quiz.t, description: c.quiz.d, timeLimitMinutes: c.quiz.min, passingScore: 70, maxAttempts: 2, showCorrectAnswers: true, status: "draft" }).returning();
    for (const [qi, q] of c.quiz.qs.entries()) {
      const base = { assessmentId: quiz.id, points: 1, sortOrder: qi, explanation: q.ex ?? null };
      if ("mc" in q) {
        const [row] = await db.insert(s.assessmentQuestions).values({ ...base, type: "multiple_choice", prompt: q.mc }).returning();
        await db.insert(s.assessmentOptions).values(q.opts.map((text, i) => ({ questionId: row.id, text, isCorrect: i === q.ok, sortOrder: i })));
      } else if ("tf" in q) {
        const [row] = await db.insert(s.assessmentQuestions).values({ ...base, type: "true_false", prompt: q.tf }).returning();
        await db.insert(s.assessmentOptions).values([
          { questionId: row.id, text: "True", isCorrect: q.ok, sortOrder: 0 },
          { questionId: row.id, text: "False", isCorrect: !q.ok, sortOrder: 1 },
        ]);
      } else {
        await db.insert(s.assessmentQuestions).values({ ...base, type: "fill_blank", prompt: q.fill, acceptedAnswers: q.ans });
      }
    }
    made++;
  }

  // student welcome announcement
  const welcome = "Selamat datang di Portal Siswa NW Global";
  if (!(await db.select({ id: s.announcements.id }).from(s.announcements).where(eq(s.announcements.title, welcome))).length)
    await db.insert(s.announcements).values({
      scope: "all_students",
      title: welcome,
      body: "<p>Di portal ini kamu bisa membuka materi, mengumpulkan tugas, mengerjakan quiz, dan melihat progres belajar.</p><p>Kalau ada kendala login atau materi tidak muncul, hubungi tutor atau admin melalui WhatsApp.</p>",
      status: "published",
      pinned: true,
    });

  // extra learning articles (published) + a draft news post for the admin to complete
  const cats = await db.select().from(s.categories);
  const cat = (type: "resource" | "news", slug: string) => cats.find((x) => x.type === type && x.slug === slug)?.id ?? null;
  for (const a of ARTICLES) {
    if ((await db.select({ id: s.articles.id }).from(s.articles).where(eq(s.articles.slug, a.slug))).length) continue;
    await db.insert(s.articles).values({ type: "resource", slug: a.slug, title: a.title, excerpt: a.excerpt, content: a.content, categoryId: cat("resource", a.cat), authorName: "Tim NW Global English", status: "published", publishedAt: new Date() });
  }
  const newsSlug = "pendaftaran-kelas-baru-dibuka";
  if (!(await db.select({ id: s.articles.id }).from(s.articles).where(eq(s.articles.slug, newsSlug))).length)
    await db.insert(s.articles).values({
      type: "news",
      slug: newsSlug,
      title: "Pendaftaran Kelas Baru NW Global English Academy Dibuka",
      excerpt: "Informasi pendaftaran kelas baru untuk program Kindergarten, Elementary, Teens, serta TOEFL & IELTS.",
      content:
        "<p><strong>[Lengkapi sebelum dipublikasikan: tanggal mulai kelas, kuota, dan biaya.]</strong></p><p>NW Global English Academy membuka pendaftaran kelas baru dengan kelas kecil maksimal 5 siswa per kelas.</p><h2>Program yang tersedia</h2><ul><li>Kindergarten Program</li><li>Elementary Program</li><li>Teens Program</li><li>TOEFL & IELTS Preparation</li></ul><h2>Cara mendaftar</h2><p>Hubungi kami melalui WhatsApp untuk konsultasi gratis dan tes penempatan.</p>",
      categoryId: cat("news", "announcement"),
      authorName: "Tim NW Global English",
      status: "draft",
    });

  await db.insert(s.websiteSettings).values({ key: "starterContentVersion", value: 1 }).onConflictDoUpdate({ target: s.websiteSettings.key, set: { value: 1 } });
  console.log(`✔ starter content (${made} courses, classes, announcement, articles)`);
}
