import { normalize, seed, type Archive, type ArchivePage, type Block } from '../content/archives'
import albums from './albums.json'
import { email, phone, phoneHref } from './contact'

export type Lang = 'vi' | 'en'
export type Photo = {
  imageId: string
  thumb: string
  full: string
  caption: Record<Lang,string>
  width: number
  height: number
}
export type EventCopy = {
  title: string
  role: string
  body: string
  highlight?: string
  summary: string
}
export type EventProfile = {
  eventId: string
  archiveId: string
  order: number
  content: Record<Lang,EventCopy>
  gallery: Photo[]
}

export const slugs = ['about','experience','events','projects','contact']
export const menus = {
  vi: [
    "Giới thiệu",
    "Kinh nghiệm",
    "Sự kiện",
    "Dự án học tập",
    "Liên hệ"
  ],
  en: [
    "About",
    "Experience",
    "Events",
    "Academic Projects",
    "Contact"
  ]
}
export const intro = {
  vi: "Tôi theo đuổi công việc điều phối sự kiện, với kinh nghiệm thực tế ở cánh sân khấu, hậu trường và tìm kiếm nhà cung cấp.",
  en: "I’m pursuing a career in event coordination, with hands-on experience in stage-wing and backstage operations and vendor sourcing."
}

const copy = {
  vi: {
    titles: [
      "Nhật Ký Hành Trình",
      "Sổ Tay Điều Phối",
      "Biên Niên Ký Sự Kiện",
      "Xưởng Ý Tưởng",
      "Thư Kết Nối"
    ],
    about: {
      title: "Tôi là ai",
      body: "Tôi là Trần Minh Phương, định hướng Event Executive / Event Coordinator tại TP. Hồ Chí Minh. Tôi được đào tạo ngành Quản trị sự kiện và dịch vụ giải trí tại Đại học Kinh tế TP. Hồ Chí Minh (UEH). Ở Sen Việt, tôi điều phối một cánh sân khấu và chuẩn bị người, đạo cụ theo Run of Show. Với VADA NEXT FORUM 2026, tôi tìm nhà cung cấp, so sánh báo giá và đề xuất phương án để Ban tổ chức lựa chọn.",
      process: "Cách tôi làm việc",
      steps: [
        [
          "Bám nhịp chương trình.",
          "Tôi theo dõi toàn bộ Run of Show để sẵn sàng cho phần việc ở cánh sân khấu mình phụ trách."
        ],
        [
          "Phối hợp đúng đầu mối.",
          "Tôi xác nhận tín hiệu vào tiết mục với đạo diễn sân khấu và báo cho đúng người cần chuẩn bị."
        ],
        [
          "So sánh phương án trước khi đề xuất.",
          "Tôi đối chiếu báo giá và yêu cầu chương trình trước khi trình lựa chọn cho Ban tổ chức."
        ]
      ],
      links: [
        "Điều phối cánh sân khấu tại ESUHAI",
        "Tìm nhà cung cấp tại VADA"
      ]
    },
    experience: [
      {
        id: "sen-viet",
        title: "Sen Việt",
        role: "Điều phối sân khấu và hậu trường · 11/2025–11/2026",
        body: "Tôi phụ trách một cánh sân khấu, theo dõi toàn bộ Run of Show và chuẩn bị người, đạo cụ trước từng tiết mục. Tôi gọi và hướng dẫn MC, ca sĩ, nhóm biểu diễn, đồng thời phối hợp theo cue với đạo diễn sân khấu và ê-kíp hậu trường."
      },
      {
        id: "watch-vn",
        title: "Watch.vn",
        role: "Quản lý cửa hàng, chi nhánh Phú Nhuận · Từ 08/2025",
        body: "Tôi xếp ca, hướng dẫn nhân viên, theo dõi hàng hóa và tồn kho, kiểm kê, tổng hợp báo cáo doanh số chi nhánh và xử lý phản hồi của khách hàng."
      },
      {
        id: "highbrow",
        title: "Highbrow Technology",
        role: "Gắn nhãn dữ liệu AI · 12/2024–05/2025",
        body: "Tôi gắn nhãn dữ liệu theo tiêu chí dự án và hỗ trợ kiểm tra chất lượng để giữ kết quả nhất quán."
      },
      {
        id: "yen-florist",
        title: "Yên Florist & Cafe",
        role: "Barista và nhân viên phục vụ · 09/2023–03/2025",
        body: "Tôi phục vụ khách, pha chế, tư vấn mua hoa và thu ngân. Vai trò này rèn cho tôi cách giao tiếp với khách và xử lý nhiều đầu việc cùng lúc."
      }
    ],
    projects: {
      title: "Hai dự án môn học tại Vient",
      contributions: "Đóng góp trong hai dự án",
      body: "Trong hai dự án, tôi tham gia phân tích insight, đề xuất concept và hình ảnh chủ đạo. Khi triển khai, tôi hỗ trợ chuẩn bị không gian, kiểm tra thiết bị, theo dõi timeline, phân công và brief thành viên, đồng thời hỗ trợ các nhóm thực hiện."
    },
    contact: {
      body: "Tôi mong được trao đổi về cơ hội Event Executive hoặc Event Coordinator tại TP. Hồ Chí Minh. Tôi có thể hỗ trợ điều phối hiện trường, chuẩn bị hậu trường và so sánh phương án nhà cung cấp theo yêu cầu chương trình.",
      send: "Gửi email",
      location: "TP. Hồ Chí Minh, Việt Nam"
    }
  },
  en: {
    titles: [
      "The Voyage Journal",
      "The Operations Handbook",
      "The Event Chronicle",
      "The Concept Workshop",
      "The Correspondence Book"
    ],
    about: {
      title: "About me",
      body: "I’m Trần Minh Phương, pursuing Event Executive and Event Coordinator roles in Ho Chi Minh City. I trained in Event and Entertainment Services Management at the University of Economics Ho Chi Minh City (UEH). At Sen Việt, I coordinated one stage wing and prepared performers and props ahead of their cues. For VADA NEXT FORUM 2026, I sourced vendors, compared quotations and proposed options for the Organizing Committee.",
      process: "How I work",
      steps: [
        [
          "Follow the whole show.",
          "I track the full Run of Show so my stage wing is ready for each segment."
        ],
        [
          "Confirm cues through the right channels.",
          "I coordinate with the stage director and notify the people who need to be ready."
        ],
        [
          "Compare options before recommending one.",
          "I check quotations against event requirements before presenting options to the Organizing Committee."
        ]
      ],
      links: [
        "Stage-wing coordination at ESUHAI",
        "Vendor sourcing at VADA"
      ]
    },
    experience: [
      {
        id: "sen-viet",
        title: "Sen Việt",
        role: "Stage and Backstage Coordination · Nov 2025–Nov 2026",
        body: "I coordinated one stage wing, followed the full Run of Show and prepared performers and props ahead of each segment. I called and guided MCs, singers and performance groups, working with the stage director and backstage crew on cues."
      },
      {
        id: "watch-vn",
        title: "Watch.vn",
        role: "Store Manager, Phu Nhuan Branch · Since Aug 2025",
        body: "I scheduled shifts, trained staff, monitored stock, carried out stocktakes, compiled branch sales reports and handled customer feedback."
      },
      {
        id: "highbrow",
        title: "Highbrow Technology",
        role: "AI Data Annotation · Dec 2024–May 2025",
        body: "I annotated data according to project guidelines and supported quality checks for consistent results."
      },
      {
        id: "yen-florist",
        title: "Yên Florist & Cafe",
        role: "Barista and Service Staff · Sep 2023–Mar 2025",
        body: "I served customers, prepared beverages, advised on flower purchases and handled payments. The role strengthened my customer communication and multitasking skills."
      }
    ],
    projects: {
      title: "Two academic projects at Vient",
      contributions: "Contributions across both projects",
      body: "Across both projects, I contributed to audience insight analysis, concept proposals and key visuals. During delivery, I helped prepare the venue, test equipment, track the timeline, assign tasks, brief team members and support the teams involved."
    },
    contact: {
      body: "I’d welcome a conversation about Event Executive or Event Coordinator opportunities in Ho Chi Minh City. I can support on-site coordination, backstage preparation and vendor comparison based on the needs of the event.",
      send: "Send an email",
      location: "Ho Chi Minh City, Vietnam"
    }
  }
}
const entries: Pick<EventProfile,'eventId'|'content'>[] = [
  {
    eventId: "esuhai-20-nam",
    content: {
      vi: {
        title: "ESUHAI 20 năm",
        role: "Sen Việt · Điều phối một cánh sân khấu",
        body: "Tôi theo dõi toàn bộ trình tự tiết mục trong khi phụ trách một cánh sân khấu. Theo cue từ đạo diễn sân khấu, tôi gọi và hướng dẫn MC, ca sĩ, nhóm biểu diễn, đồng thời chuẩn bị người và đạo cụ trước khi họ vào vị trí.",
        summary: "Tôi chuẩn bị người và đạo cụ theo cue của đạo diễn sân khấu."
      },
      en: {
        title: "ESUHAI 20th Anniversary",
        role: "Sen Việt · Stage-Wing Coordination",
        body: "I followed the entire performance sequence while coordinating one stage wing. Working from the stage director’s cues, I called and guided MCs, singers and performance groups and made sure people and props were ready before their segments.",
        summary: "I prepared performers and props for each stage cue."
      }
    }
  },
  {
    eventId: "vada-next-forum-2026",
    content: {
      vi: {
        title: "VADA NEXT FORUM 2026",
        role: "Marketing / Ban tổ chức · Tìm kiếm nhà cung cấp",
        body: "Tôi tìm và liên hệ nhà cung cấp cho tiệc trưa, phương tiện đưa đón, khách sạn và in ấn. Sau khi tổng hợp và so sánh báo giá, tôi đề xuất làm việc trực tiếp với một đơn vị cung cấp tiệc trưa. Phương án có chi phí thấp hơn và được Ban tổ chức lựa chọn.",
        highlight: "Phương án tiệc trưa được Ban tổ chức lựa chọn",
        summary: "Tôi đề xuất phương án tiệc trưa có chi phí thấp hơn và được Ban tổ chức chọn."
      },
      en: {
        title: "VADA NEXT FORUM 2026",
        role: "Marketing / Organizing Committee · Vendor Sourcing",
        body: "I sourced and contacted vendors for lunch catering, shuttle transport, accommodation and printing. After comparing quotations, I proposed working directly with a lunch caterer. The lower-cost option was selected by the Organizing Committee.",
        highlight: "Lunch catering option selected by the Organizing Committee",
        summary: "I proposed the lower-cost lunch option chosen by the Organizing Committee."
      }
    }
  },
  {
    eventId: "mot-chut-yeu-thuong-3",
    content: {
      vi: {
        title: "Một Chút Yêu Thương 3",
        role: "Sen Việt · Điều phối cánh sân khấu và hậu trường",
        body: "Tôi theo dõi kịch bản chương trình, phối hợp chuẩn bị người và hỗ trợ chuyển tiếp giữa các phần theo tiến độ.",
        summary: "Tôi hỗ trợ chuẩn bị người và chuyển tiếp giữa các phần của chương trình."
      },
      en: {
        title: "Một Chút Yêu Thương 3",
        role: "Sen Việt · Stage-Wing and Backstage Coordination",
        body: "I followed the show script, helped get people ready for their segments and supported transitions in line with the running order.",
        summary: "I helped prepare performers and supported transitions between segments."
      }
    }
  },
  {
    eventId: "ban-giao-huong-xanh",
    content: {
      vi: {
        title: "Bản Giao Hưởng Xanh",
        role: "Sen Việt · Điều phối cánh sân khấu và hậu trường",
        body: "Tôi bám trình tự chương trình, phối hợp chuẩn bị người biểu diễn và theo dõi các phần chuyển tiếp tại cánh sân khấu.",
        summary: "Tôi hỗ trợ chuẩn bị người biểu diễn và theo dõi chuyển tiếp tại cánh sân khấu."
      },
      en: {
        title: "Bản Giao Hưởng Xanh",
        role: "Sen Việt · Stage-Wing and Backstage Coordination",
        body: "I followed the show sequence, helped prepare performers and tracked transitions from the stage wing.",
        summary: "I tracked stage-wing transitions and helped performers get ready."
      }
    }
  },
  {
    eventId: "casting-giot-nuoc-mat",
    content: {
      vi: {
        title: "Casting MV “Giọt Nước Mắt”",
        role: "Sen Việt · Hỗ trợ xây dựng và điều phối buổi casting",
        body: "Tôi tham gia sắp xếp trình tự các vòng casting và xây dựng kịch bản diễn tình huống, đồng thời hướng dẫn và điều phối thí sinh theo từng lượt tuyển chọn.",
        summary: "Tôi cùng ê-kíp sắp xếp các vòng casting và hướng dẫn thí sinh."
      },
      en: {
        title: "Casting for the “Giọt Nước Mắt” Music Video",
        role: "Sen Việt · Casting Planning and Coordination Support",
        body: "I helped plan the sequence of casting rounds and develop acting scenarios, and supported candidate guidance and coordination throughout the selection process.",
        summary: "I helped plan the casting rounds and guide candidates."
      }
    }
  },
  {
    eventId: "tan-so-20s",
    content: {
      vi: {
        title: "Tần Số 20s",
        role: "Dự án môn học tại Vient",
        body: "Hồ sơ ghi lại nhận diện của dự án qua poster, ảnh tập thể và đạo cụ mang hình ảnh chiếc radio.",
        summary: "Hồ sơ ghi lại nhận diện của dự án qua poster, ảnh tập thể và đạo cụ mang hình ảnh chiếc radio."
      },
      en: {
        title: "Tần Số 20s",
        role: "Academic Project at Vient",
        body: "The project record features its poster, a group photo and a radio-inspired prop.",
        summary: "The project record features its poster, a group photo and a radio-inspired prop."
      }
    }
  },
  {
    eventId: "huong-vi-xu-hue",
    content: {
      vi: {
        title: "Hương Vị Xứ Huế",
        role: "Dự án môn học tại Vient",
        body: "Hồ sơ ghi lại phần trình bày món ăn và tương tác với người tham gia trong không gian lớp học.",
        summary: "Hồ sơ ghi lại phần trình bày món ăn và tương tác với người tham gia trong không gian lớp học."
      },
      en: {
        title: "Hương Vị Xứ Huế",
        role: "Academic Project at Vient",
        body: "The project record shows food presentation and interaction with participants in a classroom setting.",
        summary: "The project record shows food presentation and interaction with participants in a classroom setting."
      }
    }
  }
]

export const events: EventProfile[] = entries.map((entry,index) => ({
  ...entry,
  archiveId: seed[index<5 ? 2 : 3].id,
  order: index + 1,
  gallery: (albums as Record<string,Photo[]>)[entry.eventId] || []
}))

export function address(world:number, page = '') {
  return '#' + slugs[world] + (page ? '/' + page : '')
}

// Project the same editorial copy onto the two reading surfaces. Derive
// physical materials and persistent IDs from the untouched legacy seed.
export function books(lang:Lang): Archive[] {
  const {titles,about,experience,projects,contact} = copy[lang]
  const vi = lang === 'vi'
  const archive = (world:number, pages:ArchivePage[]) => normalize({
    ...seed[world], cover: structuredClone(seed[world].cover),
    title: titles[world], subtitle: menus[lang][world], pages
  })
  const p = (text:string):Block => ({t:'p',text})
  const h = (text:string):Block => ({t:'h',text})
  const note = (text:string):Block => ({t:'note',text})
  const link = (label:string,value:string,href:string):Block => ({t:'link',label,value,href})
  const eventLink = (event:EventProfile, title?:string) => {
    const i = event.archiveId===seed[2].id ? 2 : 3
    return link(i===2 ? (vi?'Sự kiện':'Event') : (vi?'Dự án':'Project'),
      title || event.content[lang].title, address(i,event.eventId))
  }
  const journal = archive(0,[
    {id:'about-me', title:about.title, blocks:[p(about.body)]},
    {id:'how-i-work', title:about.process, blocks:[
      ...about.steps.flatMap(([heading,detail]) => [h(heading),p(detail)]),
      ...about.links.map((title,i) => eventLink(events[i],title))
    ]}
  ])
  const handbook = archive(1,experience.map((job,i) => ({
    id:job.id, title:job.title, blocks:[
      h(job.role), p(job.body),
      ...(i===0 ? [0,2,3,4].map(k=>eventLink(events[k])) : [])
    ]
  })))

  // A spread starts at an odd content index (verso). Keep each event
  // opposite its own album and both languages on identical page IDs.
  function catalogue(world:2|3) {
    const group = events.filter(ev => ev.archiveId===seed[world].id)
    const contents:ArchivePage = {
      id:slugs[world]+'-index',
      title:world===2 ? (vi?'Hồ sơ sự kiện':'Event profiles') : projects.title,
      blocks:[
        ...(world===3 ? [h(projects.contributions),p(projects.body)] : []),
        ...group.map(ev => eventLink(ev))
      ]
    }
    const pages = group.flatMap<ArchivePage>(ev => {
      const {title,role,body,highlight} = ev.content[lang]
      return [
        {id:ev.eventId, project:true, title, blocks:[
          h(role), p(body), ...(highlight ? [note(highlight)] : [])
        ]},
        {id:ev.eventId+'-photos', title:vi?'Bộ ảnh':'Gallery',
          blocks:[{t:'image',media:ev.eventId,text:title}]}
      ]
    })
    return archive(world,[contents,...pages])
  }
  const mail = email?.trim()
  const letter = archive(4,[{
    id:'contact',title:vi?'Liên hệ':'Get in touch',
    blocks:[
      p(contact.body),note(contact.location),
      ...(mail ? [link(contact.send,mail,'mailto:'+mail)] : []),
      link(vi?'Gọi điện':'Call me',phone,phoneHref),
      link(vi?'Sự kiện':'Events',titles[2],address(2)),
      link(vi?'Học vấn':'Education',about.title,address(0,'about-me'))
    ]
  }])
  return [journal,handbook,catalogue(2),catalogue(3),letter]
}
