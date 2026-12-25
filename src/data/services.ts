export type ServiceIconType = "heart" | "home" | "community";

export interface Service {
  slug: string;
  number: string;
  category: string;
  title: string;
  description: string;
  icon: ServiceIconType;
  image: string;
  imageAlt: string;
  imagePosition?: string;
  about: string;
  helpItems: string[];
}

export const SERVICES: Service[] = [
  {
    slug: "personal-care",
    number: "01",
    category: "Personal Care",
    title: "Personal Care Assistance",
    description:
      "Respectful help with personal routines, comfort and independence.",
    icon: "heart",
    image: "/services/service_hero.jpg",
    imageAlt:
      "Smiling carer supporting an older woman seated at a table in her home",
    imagePosition: "50% 28%",
    about:
      "Our Personal Care Assistance service provides compassionate, respectful and personalised support with everyday activities, helping older Australians maintain their dignity, comfort and independence in the familiarity of their own homes.",
    helpItems: [
      "Assistance with bathing, showering and personal hygiene.",
      "Dressing and grooming support.",
      "Toileting and continence assistance.",
      "Mobility and safe movement around the home.",
      "Assistance with daily routines.",
      "Support with maintaining personal comfort and wellbeing.",
      "Respectful assistance tailored to individual preferences and needs.",
    ],
  },
  {
    slug: "domestic-assistance",
    number: "02",
    category: "Home Support",
    title: "Domestic Assistance",
    description:
      "Practical support to keep your home safe, comfortable and welcoming.",
    icon: "home",
    image: "/home/blog3.png",
    imageAlt: "Carer supporting an older man in a bright, comfortable bedroom",
    imagePosition: "50% 35%",
    about:
      "Our Domestic Assistance service provides practical help around the house, so your home stays clean, safe and comfortable. Our support workers work alongside you at your pace and to your preferences, helping with everyday tasks while respecting your routines and your space.",
    helpItems: [
      "Light cleaning of living areas, kitchens and bathrooms.",
      "Vacuuming, mopping and dusting.",
      "Laundry, ironing and linen changes.",
      "Washing dishes and keeping the kitchen tidy.",
      "Changing bed linen and freshening rooms.",
      "Organising and decluttering living spaces.",
      "Household tasks tailored to your routine and preferences.",
    ],
  },
  {
    slug: "community-participation",
    number: "03",
    category: "Community",
    title: "Community Participation",
    description:
      "Support to connect with activities, appointments and your community.",
    icon: "community",
    image: "/about/about_hero.jpg",
    imageAlt:
      "Support worker walking alongside an older woman in a leafy park",
    imagePosition: "50% 18%",
    about:
      "Our Community Participation service supports you to get out and about, try new things and stay connected to the people and places that matter. Whether it's a social outing, an appointment or an activity you enjoy, we'll help you take part with confidence and at your own pace.",
    helpItems: [
      "Support to attend appointments and community events.",
      "Accompanied outings to shops, cafés and local places.",
      "Help accessing social groups, clubs and classes.",
      "Support to try new hobbies and interests.",
      "Transport assistance to activities and services.",
      "Encouragement to build confidence and social connections.",
      "Flexible support tailored to your goals and interests.",
    ],
  },
  {
    slug: "social-support",
    number: "04",
    category: "Companionship",
    title: "Social Support",
    description:
      "Meaningful conversation, shared activities and consistent connection.",
    icon: "heart",
    image: "/about/value4.png",
    imageAlt:
      "Support worker sharing a warm laugh with an older man at home",
    imagePosition: "50% 20%",
    about:
      "Our Social Support service is built around companionship and genuine connection. We match you with a friendly support worker who takes the time to get to know you and share in the things you enjoy, helping to reduce loneliness and bring more conversation, laughter and purpose into your week.",
    helpItems: [
      "Regular friendly visits and phone check-ins.",
      "Meaningful conversation and a listening ear.",
      "Shared hobbies, games, crafts and interests.",
      "Walks and outings in the local community.",
      "Support to stay connected with family and friends.",
      "Help building confidence in social settings.",
      "Companionship tailored to your personality and interests.",
    ],
  },
  {
    slug: "respite-care",
    number: "05",
    category: "Carer Support",
    title: "Respite Care",
    description:
      "Flexible support that gives families and informal carers time to rest.",
    icon: "home",
    image: "/about/appointment.jpg",
    imageAlt: "Older man resting comfortably on a park bench",
    imagePosition: "50% 45%",
    about:
      "Our Respite Care service gives families and informal carers time to rest, recharge and care for their own wellbeing, with the peace of mind that their loved one is in caring hands. We provide flexible, dependable support in the home or community, shaped around your family's routines and needs.",
    helpItems: [
      "Short-term and regular in-home respite visits.",
      "Support with daily routines while you take a break.",
      "Companionship and activities for your loved one.",
      "Flexible bookings, including weekends and overnight options.",
      "Support during appointments, outings and social activities.",
      "Emergency and planned respite arrangements.",
      "Consistent, compassionate care from a familiar support worker.",
    ],
  },
  {
    slug: "meal-preparation",
    number: "06",
    category: "Daily Living",
    title: "Meal Preparation",
    description:
      "Help planning and preparing nourishing meals around your preferences.",
    icon: "community",
    image: "/home/cta.jpg",
    imageAlt:
      "Health professional discussing meal planning with an older man in a kitchen",
    imagePosition: "50% 50%",
    about:
      "Our Meal Preparation service makes it easier to enjoy wholesome, home-cooked meals that suit your tastes, dietary needs and health goals. Our support workers can help with planning, shopping and cooking, so mealtimes feel nourishing, enjoyable and stress-free.",
    helpItems: [
      "Meal planning and menu ideas based on your preferences.",
      "Assistance with grocery shopping and unpacking.",
      "Help preparing and cooking fresh, nourishing meals.",
      "Support with special dietary requirements and textures.",
      "Safe food storage, labelling and hygiene.",
      "Batch cooking and freezer meal preparation.",
      "Keeping the kitchen clean and tidy after meals.",
    ],
  },
];

export function getServiceBySlug(slug: string) {
  return SERVICES.find((service) => service.slug === slug);
}
