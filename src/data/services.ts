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
  about: string;
  helpMaxWidth: number;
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
      "Smiling carer in blue scrubs sitting beside an older man at home",
    about:
      "Our Personal Care Assistance service provides compassionate, respectful and personalised support with everyday activities, helping older Australians maintain their dignity, comfort and independence in the familiarity of their own homes.",
    helpMaxWidth: 728,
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
    image: "/services/domestic-assistance.jpg",
    imageAlt:
      "Carer in a purple shirt pouring tea for an older woman in a bright kitchen",
    about:
      "Our Domestic Assistance service helps older Australians maintain a clean, comfortable and safe living environment. We provide reliable household support tailored to individual needs, making everyday living easier while allowing clients to remain independent and comfortable in their own homes.",
    helpMaxWidth: 453,
    helpItems: [
      "General house cleaning and tidying.",
      "Laundry, washing and ironing.",
      "Changing bed linen and making beds.",
      "Kitchen cleaning and dishwashing.",
      "Bathroom and toilet cleaning.",
      "Dusting, vacuuming and mopping floors.",
      "General household organisation.",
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
    image: "/services/community-participation.jpg",
    imageAlt:
      "Care team chatting with an older woman seated in a wheelchair in a clinic",
    about:
      "Our Community Participation service encourages older Australians to stay socially connected, engaged and active within their communities. We provide personalised support to help clients participate in meaningful activities, build relationships and enjoy new experiences while maintaining their independence and sense of belonging.",
    helpMaxWidth: 564,
    helpItems: [
      "Attending community events and social gatherings.",
      "Participating in recreational and leisure activities.",
      "Visiting friends, family and local attractions.",
      "Attending religious and cultural activities.",
      "Accessing local clubs and community groups.",
      "Participating in hobbies and personal interests.",
      "Building meaningful social connections.",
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
    image: "/services/social-support.jpg",
    imageAlt:
      "Carer in purple scrubs kneeling to help an older woman put on her shoe at home",
    about:
      "Our Social Support service focuses on promoting emotional wellbeing, reducing social isolation and helping older Australians maintain meaningful relationships. Through friendly companionship and personalised assistance, we create opportunities for connection, conversation and engagement, ensuring every client feels valued, included and supported.",
    helpMaxWidth: 613,
    helpItems: [
      "Friendly companionship and meaningful conversations.",
      "Regular social visits and check-ins.",
      "Assistance with staying connected to family and friends.",
      "Participation in social and recreational activities",
      "Emotional encouragement and reassurance.",
      "Support with hobbies and personal interests.",
      "Accompanied visits and social outings.",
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
    image: "/services/respite-care.jpg",
    imageAlt:
      "Carer in a white coat showing a tablet to an older woman seated on a sofa",
    about:
      "Our Respite Care service provides temporary support for older Australians, giving family members and regular caregivers time to rest, recharge and attend to their personal needs. We ensure clients continue receiving compassionate, reliable and personalised care in a safe and comfortable environment while their usual caregivers take a well-deserved break.",
    helpMaxWidth: 566,
    helpItems: [
      "Temporary personal care and daily living assistance.",
      "Companionship and social engagement.",
      "Mobility and everyday activity support.",
      "Supervision and general wellbeing checks.",
      "Assistance with household routines.",
      "Short-term in-home care arrangements.",
      "Flexible support during caregiver breaks or emergencies.",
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
    image: "/services/meal-preparation.jpg",
    imageAlt:
      "Two women preparing fresh vegetables together in a bright blue kitchen",
    about:
      "Our Meal Preparation service supports older Australians in enjoying nutritious, balanced and enjoyable meals that meet their individual dietary needs and preferences. We provide practical assistance with meal planning and preparation, making mealtimes easier while promoting healthy eating, independence and overall wellbeing.",
    helpMaxWidth: 660,
    helpItems: [
      "Planning balanced and nutritious meals.",
      "Preparing fresh, home-cooked meals.",
      "Assistance with chopping, peeling and food preparation.",
      "Preparing meals according to dietary requirements.",
      "Supporting individual food preferences and cultural choices.",
      "Safe food storage and kitchen organisation.",
      "Assistance with serving meals.",
    ],
  },
];

export function getServiceBySlug(slug: string) {
  return SERVICES.find((service) => service.slug === slug);
}
