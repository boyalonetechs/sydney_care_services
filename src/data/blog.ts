export interface BlogTextSegment {
  text: string;
  bold?: boolean;
}

export type BlogContentBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; segments: BlogTextSegment[] }
  | { type: "image"; src: string; alt: string };

export interface BlogArticle {
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  date: string;
  image: string;
  alt: string;
  author: {
    name: string;
    avatar: string;
  };
  articleDate: string;
  content: BlogContentBlock[];
}

const INTRO_PARAGRAPH=
  "Health issues rarely appear overnight—they build quietly over time. A small rise in blood pressure, a missed medication, or subtle fatigue can be early signs of something serious. But traditional care often reacts after problems occur. Proactive monitoring changes that story, helping people stay one step ahead of health challenges before they become crises.";

export const BLOG_POSTS: BlogArticle[] = [
  {
    slug: "stay-ahead-of-health-challenges-with-proactive-monitoring",
    title: "Stay Ahead of Health Challenges with Proactive Monitoring",
    subtitle:
      "Recognizing when your loved one needs more support—without guilt, fear, or uncertainty.",
    category: "Memory&Dementia",
    date: "10 Dec 2026",
    image: "/blog/proactive-monitoring.jpg",
    alt: "Carer supporting an older man seated on the edge of his bed beside a wheelchair",
    author: {
      name: "Stephen Onyekwere",
      avatar: "/blog/author-stephen-onyekwere.jpg",
    },
    articleDate: "10 Feb 2025",
    content: [
      { type: "heading", text: "Introduction" },
      {
        type: "paragraph",
        segments: [{ text: INTRO_PARAGRAPH }],
      },
      {
        type: "heading",
        text: "Sign 1: Subtle Changes Go Unnoticed",
      },
      {
        type: "paragraph",
        segments: [{ text: INTRO_PARAGRAPH }],
      },
      { type: "heading", text: "Sign 2: Reactive Care Is Costly" },
      {
        type: "paragraph",
        segments: [
          {
            text: "Emergency visits and hospital readmissions often result from delayed responses.\nBy catching issues early, ",
          },
          { text: "proactive monitoring", bold: true },
          {
            text: " reduces both medical costs and emotional stress, turning healthcare into a process of prevention rather than rescue.",
          },
        ],
      },
      {
        type: "image",
        src: "/blog/proactive-monitoring-inline.jpg",
        alt: "Older woman embracing her carer in a bright kitchen while holding a bag of fresh fruit",
      },
      { type: "heading", text: "Sign 3: Patients Want Control" },
      {
        type: "paragraph",
        segments: [
          {
            text: "Many people with chronic conditions feel disconnected from their care, unsure of what’s working.\nReal-time updates and personalized insights help patients make informed choices daily—creating confidence, independence, and a stronger sense of partnership with their care team.",
          },
        ],
      },
    ],
  },
  {
    slug: "your-guide-to-smarter-safer-long-term-care",
    title: "Your Guide to Smarter, Safer Long-Term Care",
    subtitle:
      "Practical steps to plan ahead, choose the right support and feel confident about the road ahead.",
    category: "Health&Wellness",
    date: "14 Dec 2026",
    image: "/blog/long-term-care.jpg",
    alt: "Caregiver helping an older woman using a walker in a bright kitchen",
    author: {
      name: "Stephen Onyekwere",
      avatar: "/blog/author-stephen-onyekwere.jpg",
    },
    articleDate: "14 Dec 2026",
    content: [
      { type: "heading", text: "Introduction" },
      {
        type: "paragraph",
        segments: [
          {
            text: "Planning for long-term care can feel overwhelming, especially when needs change gradually. A clear, considered plan helps you and your family make confident decisions that protect comfort, independence and quality of life.",
          },
        ],
      },
      { type: "heading", text: "Start With an Open Conversation" },
      {
        type: "paragraph",
        segments: [
          {
            text: "Talk openly about what matters most—where you want to live, the routines that bring comfort and the support you are comfortable accepting.\nEarly conversations make it easier to align family, carers and health professionals around the same goals.",
          },
        ],
      },
      { type: "heading", text: "Choose Support That Adapts With You" },
      {
        type: "paragraph",
        segments: [
          {
            text: "Long-term care works best when it grows with your needs. ",
          },
          { text: "Flexible, personalised care", bold: true },
          {
            text: " can begin with a little help at home and expand when circumstances change, so you never feel over-supported or under-prepared.",
          },
        ],
      },
      {
        type: "image",
        src: "/home/choose.jpg",
        alt: "Support worker talking with an older woman in her home",
      },
      { type: "heading", text: "Review and Refine as Needs Change" },
      {
        type: "paragraph",
        segments: [
          {
            text: "Revisit your plan regularly with your care team. Small adjustments—new routines, extra support or different services—can make a meaningful difference and give everyone peace of mind.",
          },
        ],
      },
    ],
  },
  {
    slug: "from-data-action-chronic-care-more-effective",
    title: "From Data Action: Chronic Care More Effective",
    subtitle:
      "How everyday insights and timely adjustments can turn chronic condition management into confident, day-to-day care.",
    category: "Caregiver",
    date: "20 Dec 2026",
    image: "/blog/chronic-care.jpg",
    alt: "Doctor speaking with a patient during an in-home consultation",
    author: {
      name: "Stephen Onyekwere",
      avatar: "/blog/author-stephen-onyekwere.jpg",
    },
    articleDate: "20 Dec 2026",
    content: [
      { type: "heading", text: "Introduction" },
      {
        type: "paragraph",
        segments: [
          {
            text: "Chronic conditions don’t pause, and neither should the care around them. Consistent monitoring and clear communication help turn scattered health details into practical actions that keep people well at home.",
          },
        ],
      },
      { type: "heading", text: "See the Whole Picture" },
      {
        type: "paragraph",
        segments: [
          {
            text: "Blood pressure, medication timing, sleep and mood all tell part of the story. When these insights are recorded simply and shared with the right people, patterns emerge that might otherwise go unnoticed.",
          },
        ],
      },
      { type: "heading", text: "Turn Insights Into Action" },
      {
        type: "paragraph",
        segments: [
          { text: "Data is only useful when it leads to change. " },
          { text: "Small, consistent adjustments", bold: true },
          {
            text: " to medication routines, movement, meals and daily habits can improve comfort and reduce the risk of avoidable hospital visits.",
          },
        ],
      },
      {
        type: "image",
        src: "/home/cta.jpg",
        alt: "Health professional reviewing a care plan with an older man at home",
      },
      { type: "heading", text: "Keep the Person at the Centre" },
      {
        type: "paragraph",
        segments: [
          {
            text: "Numbers never replace conversation. The most effective chronic care combines reliable information with listening, shared decision-making and support that respects each person’s goals and preferences.",
          },
        ],
      },
    ],
  },
];

export function getBlogPostBySlug(slug: string) {
  return BLOG_POSTS.find((post) => post.slug === slug);
}
