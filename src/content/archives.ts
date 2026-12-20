// Structured migration seed. The server owns subsequent revisions.
export type Block = {id?:string} & (
  | { t: "p"; text: string }
  | { t: "h"; text: string }
  | { t: "ul"; items: string[] }
  | { t: "kv"; rows: [string, string][] }
  | { t: "link"; label: string; value: string; href?: string }
  | { t: "quote"; text: string }
  | { t: "note"; text: string }
  | { t: "image"; media:string; text:string }
  | { t: "sep" });

export interface ArchivePage {
  id: string;
  chapter?: string;
  project?:boolean;
  title: string;
  blocks: Block[];
}

export interface CoverConfig {
  motif: "compass" | "vine" | "crest" | "forge" | "celestial";
  leather: [number, number, number];
  metal: string;
  seal: string;
  form: string; // physical form of the document
  paper: [number, number, number];
  burn?: boolean;
}

export interface Archive {
  id: string;
  worldIdx: number; // index into WORLDS (data.ts)
  title: string;
  subtitle: string;
  cover: CoverConfig;
  pages: ArchivePage[];
}

export const CONTENT_STATUS: "placeholder" | "complete" = "placeholder";

export const ARCHIVES: Archive[] = [
  /* ───────────── 01 · THE CAPTAIN'S JOURNAL ───────────── */
  {
    id: "captains-journal",
    worldIdx: 0,
    title: "The Captain's Journal",
    subtitle: "About Me",
    cover: {
      motif: "compass",
      leather: [46, 30, 22],
      metal: "#c9a35a",
      seal: "#5a1c1a",
      form: "Nhật ký hàng hải bìa da, buộc dây, niêm phong sáp",
      paper: [226, 205, 165],
    },
    pages: [
      {
        id: "about-1",
        chapter: "Trang I",
        title: "Người cầm lái",
        blocks: [
          { t: "p", text: "[Một đoạn giới thiệu ngắn về bạn: bạn là ai, bạn làm nghề gì và điều gì khiến bạn bắt đầu hành trình này.]" },
          { t: "sep" },
          {
            t: "kv",
            rows: [
              ["Tên", "[Họ và tên của bạn]"],
              ["Vai trò", "[Chức danh / lĩnh vực chuyên môn]"],
              ["Nơi sinh sống", "[Thành phố, quốc gia]"],
              ["Ngôn ngữ", "[Tiếng Việt, English, …]"],
            ],
          },
          { t: "note", text: "Ghi chú bên lề: thay các mục trong ngoặc vuông bằng thông tin thật." },
        ],
      },
      {
        id: "about-2",
        chapter: "Trang II",
        title: "Câu chuyện & hành trình",
        blocks: [
          { t: "p", text: "[Kể về điểm khởi đầu: lần đầu bạn bước vào nghề, người hoặc sự kiện đã định hướng bạn.]" },
          { t: "h", text: "Các cột mốc" },
          {
            t: "ul",
            items: [
              "[Năm] — [Cột mốc đầu tiên]",
              "[Năm] — [Cột mốc quan trọng tiếp theo]",
              "[Năm] — [Vị trí hoặc dự án hiện tại]",
            ],
          },
        ],
      },
      {
        id: "about-3",
        chapter: "Trang III",
        title: "Triết lý làm việc",
        blocks: [
          { t: "quote", text: "[Một câu nói hoặc nguyên tắc dẫn đường cho cách bạn làm việc.]" },
          { t: "sep" },
          {
            t: "ul",
            items: [
              "[Nguyên tắc 1 — điều bạn không bao giờ thỏa hiệp]",
              "[Nguyên tắc 2 — cách bạn làm việc với đồng đội, khách hàng]",
              "[Nguyên tắc 3 — cách bạn xử lý khó khăn]",
            ],
          },
        ],
      },
      {
        id: "about-4",
        chapter: "Trang IV",
        title: "Định hướng & giá trị",
        blocks: [
          { t: "p", text: "[Bạn đang hướng tới điều gì trong 1–3 năm tới? Loại cơ hội, đối tác hoặc dự án bạn mong muốn.]" },
          { t: "h", text: "Giá trị cá nhân" },
          { t: "ul", items: ["[Giá trị 1]", "[Giá trị 2]", "[Giá trị 3]"] },
          { t: "note", text: "Hành trình vẫn tiếp tục — hãy lật sang các tài liệu khác." },
        ],
      },
    ],
  },

  /* ───────────── 02 · THE ANCIENT CODEX ───────────── */
  {
    id: "ancient-codex",
    worldIdx: 1,
    title: "The Ancient Codex",
    subtitle: "Skills & Journey",
    cover: {
      motif: "vine",
      leather: [34, 48, 36],
      metal: "#8fb89a",
      seal: "#2e4a38",
      form: "Bản thảo cổ đóng gáy, hoa văn hữu cơ",
      paper: [214, 208, 170],
    },
    pages: [
      {
        id: "skills-1",
        chapter: "Chương I",
        title: "Tổng quan kỹ năng",
        blocks: [
          { t: "p", text: "[Tóm tắt 2–3 câu về nhóm kỹ năng cốt lõi của bạn.]" },
          { t: "h", text: "Nhóm kỹ năng chính" },
          { t: "ul", items: ["[Kỹ năng chuyên môn 1]", "[Kỹ năng chuyên môn 2]", "[Kỹ năng mềm 1]", "[Kỹ năng mềm 2]"] },
        ],
      },
      {
        id: "skills-2",
        chapter: "Chương II",
        title: "Công nghệ & công cụ",
        blocks: [
          {
            t: "kv",
            rows: [
              ["Ngôn ngữ", "[Ví dụ: TypeScript, …]"],
              ["Framework", "[Ví dụ: React, …]"],
              ["Đồ họa / 3D", "[Ví dụ: Three.js, Blender, …]"],
              ["Thiết kế", "[Ví dụ: Figma, …]"],
              ["Khác", "[Công cụ khác]"],
            ],
          },
        ],
      },
      {
        id: "skills-3",
        chapter: "Chương III",
        title: "Quá trình học tập",
        blocks: [
          { t: "p", text: "[Trường lớp, khóa học, chứng chỉ, hoặc con đường tự học của bạn.]" },
          { t: "ul", items: ["[Cơ sở đào tạo / khóa học] — [Năm]", "[Chứng chỉ nếu có] — [Năm]"] },
        ],
      },
      {
        id: "skills-4",
        chapter: "Chương IV",
        title: "Kinh nghiệm",
        blocks: [
          { t: "h", text: "[Vị trí] · [Đơn vị]" },
          { t: "p", text: "[Mô tả vai trò và thành quả chính, [thời gian].]" },
          { t: "h", text: "[Vị trí] · [Đơn vị]" },
          { t: "p", text: "[Mô tả vai trò và thành quả chính, [thời gian].]" },
        ],
      },
      {
        id: "skills-5",
        chapter: "Chương V",
        title: "Những cột mốc phát triển",
        blocks: [
          { t: "ul", items: ["[Cột mốc kỹ năng 1]", "[Cột mốc kỹ năng 2]", "[Giải thưởng / ghi nhận nếu có]"] },
          { t: "note", text: "Chỉ ghi những điều có thật và có thể kiểm chứng." },
        ],
      },
    ],
  },

  /* ───────────── 03 · THE ROYAL LEGACY ARCHIVES ───────────── */
  {
    id: "royal-legacy",
    worldIdx: 2,
    title: "The Royal Legacy Archives",
    subtitle: "My Projects",
    cover: {
      motif: "crest",
      leather: [74, 24, 20],
      metal: "#d9b362",
      seal: "#6a1414",
      form: "Hồ sơ hoàng gia bìa da đỏ nâu, viền vàng cổ",
      paper: [232, 214, 176],
    },
    pages: [
      {
        id: "proj-index",
        chapter: "Mục lục",
        title: "Danh mục dự án",
        blocks: [
          { t: "p", text: "Các dự án tiêu biểu được lưu trữ theo thứ tự thời gian. Số lượng trang sẽ tăng theo số dự án thực tế." },
          { t: "ul", items: ["I · [Tên dự án 01]", "II · [Tên dự án 02]", "III · [Tên dự án 03]"] },
        ],
      },
      {
        id: "proj-1",
        chapter: "Dự án I",
        title: "[Tên dự án 01]",
        blocks: [
          { t: "kv", rows: [["Vai trò", "[Vai trò của bạn]"], ["Thời gian", "[Thời gian]"], ["Công nghệ", "[Danh sách công nghệ]"]] },
          { t: "h", text: "Bài toán" },
          { t: "p", text: "[Vấn đề cần giải quyết và bối cảnh.]" },
          { t: "h", text: "Giải pháp & kết quả" },
          { t: "p", text: "[Bạn đã làm gì, kết quả đo được là gì.]" },
          { t: "link", label: "Xem dự án", value: "[Liên kết dự án]" },
        ],
      },
      {
        id: "proj-2",
        chapter: "Dự án II",
        title: "[Tên dự án 02]",
        blocks: [
          { t: "kv", rows: [["Vai trò", "[Vai trò của bạn]"], ["Thời gian", "[Thời gian]"], ["Công nghệ", "[Danh sách công nghệ]"]] },
          { t: "h", text: "Thử thách" },
          { t: "p", text: "[Thử thách kỹ thuật hoặc thiết kế lớn nhất.]" },
          { t: "h", text: "Kết quả" },
          { t: "p", text: "[Thành quả cuối cùng.]" },
          { t: "link", label: "Xem dự án", value: "[Liên kết dự án]" },
        ],
      },
      {
        id: "proj-process",
        chapter: "Quy trình",
        title: "Cách một dự án được rèn",
        blocks: [
          {
            t: "ul",
            items: ["1 · Khám phá và nghiên cứu", "2 · Phác thảo và thử nghiệm", "3 · Xây dựng và kiểm thử", "4 · Phát hành và cải tiến"],
          },
          { t: "note", text: "[Điều chỉnh lại quy trình cho đúng với cách bạn làm việc.]" },
        ],
      },
      {
        id: "proj-tech",
        chapter: "Công nghệ",
        title: "Công nghệ đã sử dụng",
        blocks: [{ t: "p", text: "[Tổng hợp công nghệ bạn dùng nhiều nhất qua các dự án và lý do chọn chúng.]" }, { t: "ul", items: ["[Công nghệ A]", "[Công nghệ B]", "[Công nghệ C]"] }],
      },
      {
        id: "proj-links",
        chapter: "Kết quả",
        title: "Hình ảnh & liên kết",
        blocks: [
          { t: "link", label: "Portfolio", value: "[Liên kết portfolio]" },
          { t: "link", label: "GitHub", value: "[Liên kết GitHub]" },
          { t: "link", label: "Behance / Dribbble", value: "[Liên kết]" },
        ],
      },
    ],
  },

  /* ───────────── 04 · THE FORBIDDEN BLUEPRINTS ───────────── */
  {
    id: "forbidden-blueprints",
    worldIdx: 3,
    title: "The Forbidden Blueprints",
    subtitle: "Lab & Vision",
    cover: {
      motif: "forge",
      leather: [20, 18, 18],
      metal: "#8a7a70",
      seal: "#7a2a10",
      form: "Hồ sơ nghiên cứu cổ, bìa da đen, chốt sắt",
      paper: [212, 194, 160],
      burn: true,
    },
    pages: [
      { id: "lab-1", chapter: "Bản vẽ I", title: "Ý tưởng đang nghiên cứu", blocks: [{ t: "p", text: "[Chủ đề, câu hỏi hoặc công nghệ bạn đang khám phá.]" }, { t: "ul", items: ["[Ý tưởng 1]", "[Ý tưởng 2]"] }] },
      { id: "lab-2", chapter: "Bản vẽ II", title: "Thử nghiệm sáng tạo", blocks: [{ t: "p", text: "[Một thử nghiệm bạn đã làm: mục tiêu, cách làm, kết quả.]" }, { t: "link", label: "Demo", value: "[Liên kết demo]" }] },
      { id: "lab-3", chapter: "Bản vẽ III", title: "Công nghệ & phương pháp", blocks: [{ t: "kv", rows: [["Công nghệ", "[…]"], ["Phương pháp", "[…]"], ["Công cụ", "[…]"]] }] },
      { id: "lab-4", chapter: "Bản vẽ IV", title: "Định hướng tương lai", blocks: [{ t: "p", text: "[Bạn muốn đưa kỹ năng của mình tới đâu trong tương lai.]" }] },
      { id: "lab-5", chapter: "Bản vẽ V", title: "Dự án dự kiến", blocks: [{ t: "ul", items: ["[Dự án dự kiến 1]", "[Dự án dự kiến 2]", "[Dự án dự kiến 3]"] }, { t: "note", text: "Hãy chỉ ghi các dự án bạn thực sự dự định thực hiện." }] },
    ],
  },

  /* ───────────── 05 · THE CELESTIAL LETTERS ───────────── */
  {
    id: "celestial-letters",
    worldIdx: 4,
    title: "The Celestial Letters",
    subtitle: "Contact",
    cover: {
      motif: "celestial",
      leather: [24, 34, 62],
      metal: "#c3cfdc",
      seal: "#8fa3bf",
      form: "Tập thư tín và hải đồ thiên văn, niêm phong bạc",
      paper: [226, 228, 224],
    },
    pages: [
      { id: "contact-1", chapter: "Thư I", title: "Lời kết hành trình", blocks: [{ t: "p", text: "[Một lời nhắn cuối: cảm ơn người đọc và điều bạn muốn họ nhớ.]" }] },
      { id: "contact-2", chapter: "Thư II", title: "Thông tin liên hệ", blocks: [{ t: "kv", rows: [["Email", "[email@cua-ban.com]"], ["Điện thoại", "[Số điện thoại]"], ["Khu vực", "[Thành phố, múi giờ]"]] }] },
      { id: "contact-3", chapter: "Thư III", title: "Email & mạng xã hội", blocks: [{ t: "link", label: "Email", value: "[email@cua-ban.com]" }, { t: "link", label: "LinkedIn", value: "[Liên kết LinkedIn]" }, { t: "link", label: "GitHub", value: "[Liên kết GitHub]" }] },
      { id: "contact-4", chapter: "Thư IV", title: "Lời mời hợp tác", blocks: [{ t: "p", text: "[Bạn đang tìm kiếm loại hợp tác nào? Hãy mô tả ngắn gọn và cách tốt nhất để liên hệ.]" }, { t: "quote", text: "Mọi kết thúc đều mở ra một chuyến đi mới." }] },
    ],
  },
];

export const archiveForWorld = (worldIdx: number) => ARCHIVES.find((a) => a.worldIdx === worldIdx)!;

export function normalize(a:Archive){
  a.pages.forEach(p=>p.blocks.forEach((b,i)=>{b.id??=p.id+'-b'+i}))
  return a
}
ARCHIVES.forEach(normalize)
export const seed=structuredClone(ARCHIVES)
export const install=(i:number,a:Archive)=>{ARCHIVES[i]=normalize({...a,cover:seed[i].cover,worldIdx:i,id:seed[i].id})}
