use anyhow::{anyhow, Context, Result};
use chrono::{DateTime, Duration, NaiveDate, Utc};
use chrono_tz::Tz;
use serde_json::{json, Value};
use sydney_care_backend::config::{load_dotenv, Config};
use sydney_care_backend::domain::{sydney_local_to_utc, week_start};
use sydney_care_backend::infrastructure::connect_with_retry;
use sydney_care_backend::infrastructure::password::hash_password;
use sydney_care_backend::{init_tracing, run_migrations};
use uuid::Uuid;

fn uid(base: u128, n: u128) -> Uuid {
    Uuid::from_u128(base + n)
}

const STAFF_BASE: u128 = 0x1111_1111_1111_7111_8111_0000_0000_0000;
const CARER_BASE: u128 = 0x2222_2222_2222_7222_8222_0000_0000_0000;
const SERVICE_BASE: u128 = 0x3333_3333_3333_7333_8333_0000_0000_0000;
const HELP_BASE: u128 = 0x3434_3434_3434_7434_8434_0000_0000_0000;
const CLIENT_BASE: u128 = 0x4444_4444_4444_7444_8444_0000_0000_0000;
const REFERRAL_BASE: u128 = 0x5555_5555_5555_7555_8555_0000_0000_0000;
const REFERRAL_EVENT_BASE: u128 = 0x5656_5656_5656_7565_8565_0000_0000_0000;
const APPT_BASE: u128 = 0x6666_6666_6666_7666_8666_0000_0000_0000;
const POST_BASE: u128 = 0x7777_7777_7777_7777_8777_0000_0000_0000;
const NOTIF_BASE: u128 = 0x8888_8888_8888_7888_8888_0000_0000_0000;

const CARERS: [(&str, &str); 4] = [
    ("Ngozi Eze", "Registered Carer"),
    ("Liam Walsh", "Support Worker"),
    ("Sofia Marino", "Support Worker"),
    ("Aisha Rahman", "Respite Carer"),
];

struct ServiceSeed {
    slug: &'static str,
    number: &'static str,
    category: &'static str,
    title: &'static str,
    description: &'static str,
    icon: &'static str,
    image: &'static str,
    image_alt: &'static str,
    about: &'static str,
    help_max_width: i32,
    help_items: &'static [&'static str],
    active_clients: i32,
    weekly_hours: i32,
    capacity: i32,
    trend: &'static str,
}

const SERVICES: [ServiceSeed; 6] = [
    ServiceSeed {
        slug: "personal-care",
        number: "01",
        category: "Personal Care",
        title: "Personal Care Assistance",
        description: "Respectful help with personal routines, comfort and independence.",
        icon: "heart",
        image: "/services/service_hero.jpg",
        image_alt: "Smiling carer in blue scrubs sitting beside an older man at home",
        about: "Our Personal Care Assistance service provides compassionate, respectful and personalised support with everyday activities, helping older Australians maintain their dignity, comfort and independence in the familiarity of their own homes.",
        help_max_width: 728,
        help_items: &[
            "Assistance with bathing, showering and personal hygiene.",
            "Dressing and grooming support.",
            "Toileting and continence assistance.",
            "Mobility and safe movement around the home.",
            "Assistance with daily routines.",
            "Support with maintaining personal comfort and wellbeing.",
            "Respectful assistance tailored to individual preferences and needs.",
        ],
        active_clients: 46,
        weekly_hours: 148,
        capacity: 92,
        trend: "+8%",
    },
    ServiceSeed {
        slug: "domestic-assistance",
        number: "02",
        category: "Home Support",
        title: "Domestic Assistance",
        description: "Practical support to keep your home safe, comfortable and welcoming.",
        icon: "home",
        image: "/services/domestic-assistance.jpg",
        image_alt: "Carer in a purple shirt pouring tea for an older woman in a bright kitchen",
        about: "Our Domestic Assistance service helps older Australians maintain a clean, comfortable and safe living environment. We provide reliable household support tailored to individual needs, making everyday living easier while allowing clients to remain independent and comfortable in their own homes.",
        help_max_width: 453,
        help_items: &[
            "General house cleaning and tidying.",
            "Laundry, washing and ironing.",
            "Changing bed linen and making beds.",
            "Kitchen cleaning and dishwashing.",
            "Bathroom and toilet cleaning.",
            "Dusting, vacuuming and mopping floors.",
            "General household organisation.",
        ],
        active_clients: 32,
        weekly_hours: 96,
        capacity: 78,
        trend: "+4%",
    },
    ServiceSeed {
        slug: "community-participation",
        number: "03",
        category: "Community",
        title: "Community Participation",
        description: "Support to connect with activities, appointments and your community.",
        icon: "community",
        image: "/services/community-participation.jpg",
        image_alt: "Care team chatting with an older woman seated in a wheelchair in a clinic",
        about: "Our Community Participation service encourages older Australians to stay socially connected, engaged and active within their communities. We provide personalised support to help clients participate in meaningful activities, build relationships and enjoy new experiences while maintaining their independence and sense of belonging.",
        help_max_width: 564,
        help_items: &[
            "Attending community events and social gatherings.",
            "Participating in recreational and leisure activities.",
            "Visiting friends, family and local attractions.",
            "Attending religious and cultural activities.",
            "Accessing local clubs and community groups.",
            "Participating in hobbies and personal interests.",
            "Building meaningful social connections.",
        ],
        active_clients: 21,
        weekly_hours: 72,
        capacity: 64,
        trend: "+11%",
    },
    ServiceSeed {
        slug: "social-support",
        number: "04",
        category: "Companionship",
        title: "Social Support",
        description: "Meaningful conversation, shared activities and consistent connection.",
        icon: "heart",
        image: "/services/social-support.jpg",
        image_alt: "Carer in purple scrubs kneeling to help an older woman put on her shoe at home",
        about: "Our Social Support service focuses on promoting emotional wellbeing, reducing social isolation and helping older Australians maintain meaningful relationships. Through friendly companionship and personalised assistance, we create opportunities for connection, conversation and engagement, ensuring every client feels valued, included and supported.",
        help_max_width: 613,
        help_items: &[
            "Friendly companionship and meaningful conversations.",
            "Regular social visits and check-ins.",
            "Assistance with staying connected to family and friends.",
            "Participation in social and recreational activities",
            "Emotional encouragement and reassurance.",
            "Support with hobbies and personal interests.",
            "Accompanied visits and social outings.",
        ],
        active_clients: 16,
        weekly_hours: 48,
        capacity: 58,
        trend: "+3%",
    },
    ServiceSeed {
        slug: "respite-care",
        number: "05",
        category: "Carer Support",
        title: "Respite Care",
        description: "Flexible support that gives families and informal carers time to rest.",
        icon: "home",
        image: "/services/respite-care.jpg",
        image_alt: "Carer in a white coat showing a tablet to an older woman seated on a sofa",
        about: "Our Respite Care service provides temporary support for older Australians, giving family members and regular caregivers time to rest, recharge and attend to their personal needs. We ensure clients continue receiving compassionate, reliable and personalised care in a safe and comfortable environment while their usual caregivers take a well-deserved break.",
        help_max_width: 566,
        help_items: &[
            "Temporary personal care and daily living assistance.",
            "Companionship and social engagement.",
            "Mobility and everyday activity support.",
            "Supervision and general wellbeing checks.",
            "Assistance with household routines.",
            "Short-term in-home care arrangements.",
            "Flexible support during caregiver breaks or emergencies.",
        ],
        active_clients: 8,
        weekly_hours: 30,
        capacity: 46,
        trend: "-2%",
    },
    ServiceSeed {
        slug: "meal-preparation",
        number: "06",
        category: "Daily Living",
        title: "Meal Preparation",
        description: "Help planning and preparing nourishing meals around your preferences.",
        icon: "community",
        image: "/services/meal-preparation.jpg",
        image_alt: "Two women preparing fresh vegetables together in a bright blue kitchen",
        about: "Our Meal Preparation service supports older Australians in enjoying nutritious, balanced and enjoyable meals that meet their individual dietary needs and preferences. We provide practical assistance with meal planning and preparation, making mealtimes easier while promoting healthy eating, independence and overall wellbeing.",
        help_max_width: 660,
        help_items: &[
            "Planning balanced and nutritious meals.",
            "Preparing fresh, home-cooked meals.",
            "Assistance with chopping, peeling and food preparation.",
            "Preparing meals according to dietary requirements.",
            "Supporting individual food preferences and cultural choices.",
            "Safe food storage and kitchen organisation.",
            "Assistance with serving meals.",
        ],
        active_clients: 5,
        weekly_hours: 18,
        capacity: 41,
        trend: "+6%",
    },
];

const WEEKLY_HOURS: [(&str, i32, i32); 7] = [
    ("Mon", 74, 72),
    ("Tue", 72, 68),
    ("Wed", 66, 64),
    ("Thu", 64, 62),
    ("Fri", 62, 60),
    ("Sat", 48, 46),
    ("Sun", 42, 40),
];

struct ClientSeed {
    first_name: &'static str,
    last_name: &'static str,
    date_of_birth: &'static str,
    email: &'static str,
    phone: &'static str,
    suburb: &'static str,
    service_slug: &'static str,
    carer_idx: usize,
    status: &'static str,
    joined_date: &'static str,
    review_date: Option<&'static str>,
}

const CLIENTS: [ClientSeed; 12] = [
    ClientSeed {
        first_name: "Margaret",
        last_name: "Whitfield",
        date_of_birth: "1948-03-14",
        email: "margaret.whitfield@example.com",
        phone: "+61 412 555 018",
        suburb: "Randwick",
        service_slug: "personal-care",
        carer_idx: 0,
        status: "active",
        joined_date: "2026-10-12",
        review_date: None,
    },
    ClientSeed {
        first_name: "Arthur",
        last_name: "Delaney",
        date_of_birth: "1952-07-22",
        email: "arthur.delaney@example.com",
        phone: "+61 438 555 204",
        suburb: "Marrickville",
        service_slug: "domestic-assistance",
        carer_idx: 1,
        status: "active",
        joined_date: "2026-11-03",
        review_date: None,
    },
    ClientSeed {
        first_name: "Rosa",
        last_name: "Napolitano",
        date_of_birth: "1944-05-10",
        email: "rosa.napolitano@example.com",
        phone: "+61 401 555 672",
        suburb: "Leichhardt",
        service_slug: "social-support",
        carer_idx: 2,
        status: "active",
        joined_date: "2026-09-08",
        review_date: None,
    },
    ClientSeed {
        first_name: "Walter",
        last_name: "Nguyen",
        date_of_birth: "1957-02-18",
        email: "walter.nguyen@example.com",
        phone: "+61 419 555 330",
        suburb: "Hurstville",
        service_slug: "community-participation",
        carer_idx: 0,
        status: "active",
        joined_date: "2026-08-15",
        review_date: None,
    },
    ClientSeed {
        first_name: "Evelyn",
        last_name: "Fitzgerald",
        date_of_birth: "1941-09-05",
        email: "evelyn.fitzgerald@example.com",
        phone: "+61 427 555 846",
        suburb: "Coogee",
        service_slug: "respite-care",
        carer_idx: 3,
        status: "active",
        joined_date: "2026-06-10",
        review_date: None,
    },
    ClientSeed {
        first_name: "Stan",
        last_name: "Kowalski",
        date_of_birth: "1955-04-30",
        email: "stan.kowalski@example.com",
        phone: "+61 433 555 119",
        suburb: "Kensington",
        service_slug: "meal-preparation",
        carer_idx: 1,
        status: "new",
        joined_date: "2026-12-22",
        review_date: None,
    },
    ClientSeed {
        first_name: "Lorna",
        last_name: "Adeyemi",
        date_of_birth: "1946-08-12",
        email: "lorna.adeyemi@example.com",
        phone: "+61 448 555 902",
        suburb: "Botany",
        service_slug: "personal-care",
        carer_idx: 3,
        status: "new",
        joined_date: "2026-12-24",
        review_date: None,
    },
    ClientSeed {
        first_name: "Desmond",
        last_name: "O'Connell",
        date_of_birth: "1950-11-03",
        email: "desmond.oconnell@example.com",
        phone: "+61 405 555 477",
        suburb: "Kingsford",
        service_slug: "domestic-assistance",
        carer_idx: 2,
        status: "active",
        joined_date: "2026-07-07",
        review_date: None,
    },
    ClientSeed {
        first_name: "Nancy",
        last_name: "Zhao",
        date_of_birth: "1958-06-21",
        email: "nancy.zhao@example.com",
        phone: "+61 435 555 608",
        suburb: "Rosebery",
        service_slug: "meal-preparation",
        carer_idx: 1,
        status: "on_hold",
        joined_date: "2026-04-14",
        review_date: Some("2027-01-06"),
    },
    ClientSeed {
        first_name: "Priya",
        last_name: "Raman",
        date_of_birth: "1953-04-09",
        email: "priya.raman@example.com",
        phone: "+61 416 555 285",
        suburb: "Mascot",
        service_slug: "community-participation",
        carer_idx: 0,
        status: "active",
        joined_date: "2026-10-20",
        review_date: None,
    },
    ClientSeed {
        first_name: "Gordon",
        last_name: "Blackwood",
        date_of_birth: "1949-11-27",
        email: "gordon.blackwood@example.com",
        phone: "+61 422 555 763",
        suburb: "Paddington",
        service_slug: "social-support",
        carer_idx: 2,
        status: "active",
        joined_date: "2026-09-15",
        review_date: None,
    },
    ClientSeed {
        first_name: "Keith",
        last_name: "Morrison",
        date_of_birth: "1940-02-14",
        email: "keith.morrison@example.com",
        phone: "+61 414 555 951",
        suburb: "Alexandria",
        service_slug: "respite-care",
        carer_idx: 3,
        status: "active",
        joined_date: "2026-08-04",
        review_date: None,
    },
];

struct ReferralSeed {
    client_name: &'static str,
    phone: &'static str,
    email: &'static str,
    suburb: &'static str,
    service_slug: &'static str,
    referrer: &'static str,
    days_offset: i64,
    hour: u32,
    minute: u32,
    status: &'static str,
    note: &'static str,
}

const REFERRALS: [ReferralSeed; 12] = [
    ReferralSeed {
        client_name: "Margaret Whitfield",
        phone: "+61 412 555 018",
        email: "margaret.whitfield@example.com",
        suburb: "Randwick",
        service_slug: "personal-care",
        referrer: "Dr. Helen Park — Prince of Wales",
        days_offset: 0,
        hour: 9,
        minute: 12,
        status: "new",
        note: "Requires morning personal care support and gentle mobility assistance around the home. Client prefers a female carer and has a current care plan from her GP.",
    },
    ReferralSeed {
        client_name: "Arthur Delaney",
        phone: "+61 438 555 204",
        email: "arthur.delaney@example.com",
        suburb: "Marrickville",
        service_slug: "domestic-assistance",
        referrer: "Family — son, Michael Delaney",
        days_offset: 0,
        hour: 8,
        minute: 40,
        status: "new",
        note: "Family is requesting fortnightly domestic assistance including laundry and light cleaning. Arthur lives independently and would like consistent support on Friday mornings.",
    },
    ReferralSeed {
        client_name: "Rosa Napolitano",
        phone: "+61 401 555 672",
        email: "rosa.napolitano@example.com",
        suburb: "Leichhardt",
        service_slug: "social-support",
        referrer: "Self-referral",
        days_offset: -1,
        hour: 16,
        minute: 5,
        status: "new",
        note: "Looking for companionship and accompanied outings twice a week. Rosa enjoys cooking, local markets and attends a weekly community group in Haberfield.",
    },
    ReferralSeed {
        client_name: "Walter Nguyen",
        phone: "+61 419 555 330",
        email: "walter.nguyen@example.com",
        suburb: "Hurstville",
        service_slug: "community-participation",
        referrer: "My Aged Care portal",
        days_offset: -1,
        hour: 13,
        minute: 22,
        status: "in_review",
        note: "Seeking support to attend community activities and appointments. A home assessment has been proposed for early next week to confirm transport needs.",
    },
    ReferralSeed {
        client_name: "Evelyn Fitzgerald",
        phone: "+61 427 555 846",
        email: "evelyn.fitzgerald@example.com",
        suburb: "Coogee",
        service_slug: "respite-care",
        referrer: "Carer — daughter, Claire",
        days_offset: -2,
        hour: 11,
        minute: 30,
        status: "in_review",
        note: "Daughter provides full-time care and has asked about short-term respite one day per week. Flexible start date and a preference for Wednesday or Thursday.",
    },
    ReferralSeed {
        client_name: "Stan Kowalski",
        phone: "+61 433 555 119",
        email: "stan.kowalski@example.com",
        suburb: "Kensington",
        service_slug: "meal-preparation",
        referrer: "GP — Dr. Marcus Lee",
        days_offset: -2,
        hour: 9,
        minute: 50,
        status: "scheduled",
        note: "Low-sodium, diabetic-friendly meal preparation twice weekly. Initial visit booked with Liam Walsh to discuss dietary preferences and safe food storage.",
    },
    ReferralSeed {
        client_name: "Lorna Adeyemi",
        phone: "+61 448 555 902",
        email: "lorna.adeyemi@example.com",
        suburb: "Botany",
        service_slug: "personal-care",
        referrer: "My Aged Care portal",
        days_offset: -5,
        hour: 14,
        minute: 15,
        status: "scheduled",
        note: "Morning showering and dressing support requested three days per week. Care plan has been approved and the first visit is confirmed with Aisha Rahman.",
    },
    ReferralSeed {
        client_name: "Desmond O'Connell",
        phone: "+61 405 555 477",
        email: "desmond.oconnell@example.com",
        suburb: "Kingsford",
        service_slug: "domestic-assistance",
        referrer: "Family — niece, Sarah",
        days_offset: -6,
        hour: 10,
        minute: 5,
        status: "scheduled",
        note: "Weekly laundry, vacuuming and kitchen support. Desmond is hard of hearing, so please confirm visits by SMS as well as phone.",
    },
    ReferralSeed {
        client_name: "Priya Raman",
        phone: "+61 416 555 285",
        email: "priya.raman@example.com",
        suburb: "Mascot",
        service_slug: "community-participation",
        referrer: "Self-referral",
        days_offset: -7,
        hour: 15,
        minute: 40,
        status: "active",
        note: "Supports community garden visits and a weekly library group. Client is independent with personal care and only requires transport and accompaniment.",
    },
    ReferralSeed {
        client_name: "Gordon Blackwood",
        phone: "+61 422 555 763",
        email: "gordon.blackwood@example.com",
        suburb: "Paddington",
        service_slug: "social-support",
        referrer: "GP — Dr. Amelia Ross",
        days_offset: -9,
        hour: 12,
        minute: 10,
        status: "active",
        note: "Weekly companionship visits and a fortnightly coffee outing. Gordon enjoys crossword puzzles, cricket and talking about his time as a teacher.",
    },
    ReferralSeed {
        client_name: "Nancy Zhao",
        phone: "+61 435 555 608",
        email: "nancy.zhao@example.com",
        suburb: "Rosebery",
        service_slug: "meal-preparation",
        referrer: "Family — son, David",
        days_offset: -10,
        hour: 9,
        minute: 25,
        status: "active",
        note: "Culturally familiar meals prepared weekly. Family is temporarily pausing visits while Nancy recovers from a hospital stay; resume date to be confirmed.",
    },
    ReferralSeed {
        client_name: "Keith Morrison",
        phone: "+61 414 555 951",
        email: "keith.morrison@example.com",
        suburb: "Alexandria",
        service_slug: "respite-care",
        referrer: "My Aged Care portal",
        days_offset: -11,
        hour: 16,
        minute: 45,
        status: "active",
        note: "Ongoing Thursday respite visits so his wife can attend her own appointments. Care notes are reviewed monthly with the family.",
    },
];

struct AppointmentSeed {
    day_offset: i64,
    hour: u32,
    minute: u32,
    duration_minutes: i32,
    client_idx: usize,
    carer_idx: usize,
    service_slug: &'static str,
    suburb: &'static str,
    status: &'static str,
    notes: Option<&'static str>,
}

const APPOINTMENTS: [AppointmentSeed; 15] = [
    AppointmentSeed { day_offset: 0, hour: 8, minute: 30, duration_minutes: 90, client_idx: 0, carer_idx: 0, service_slug: "personal-care", suburb: "Randwick", status: "confirmed", notes: None },
    AppointmentSeed { day_offset: 0, hour: 10, minute: 15, duration_minutes: 60, client_idx: 1, carer_idx: 1, service_slug: "domestic-assistance", suburb: "Marrickville", status: "confirmed", notes: None },
    AppointmentSeed { day_offset: 0, hour: 12, minute: 30, duration_minutes: 120, client_idx: 2, carer_idx: 2, service_slug: "social-support", suburb: "Leichhardt", status: "pending", notes: Some("Awaiting client confirmation of first visit time.") },
    AppointmentSeed { day_offset: 0, hour: 14, minute: 0, duration_minutes: 60, client_idx: 3, carer_idx: 0, service_slug: "community-participation", suburb: "Hurstville", status: "confirmed", notes: None },
    AppointmentSeed { day_offset: 0, hour: 15, minute: 30, duration_minutes: 60, client_idx: 4, carer_idx: 3, service_slug: "respite-care", suburb: "Coogee", status: "confirmed", notes: None },
    AppointmentSeed { day_offset: 1, hour: 9, minute: 0, duration_minutes: 60, client_idx: 5, carer_idx: 1, service_slug: "meal-preparation", suburb: "Kensington", status: "confirmed", notes: None },
    AppointmentSeed { day_offset: 1, hour: 11, minute: 0, duration_minutes: 90, client_idx: 6, carer_idx: 3, service_slug: "personal-care", suburb: "Botany", status: "confirmed", notes: None },
    AppointmentSeed { day_offset: 1, hour: 13, minute: 30, duration_minutes: 60, client_idx: 7, carer_idx: 2, service_slug: "domestic-assistance", suburb: "Kingsford", status: "pending", notes: Some("Please confirm by phone and SMS.") },
    AppointmentSeed { day_offset: 2, hour: 8, minute: 45, duration_minutes: 60, client_idx: 9, carer_idx: 0, service_slug: "community-participation", suburb: "Mascot", status: "confirmed", notes: None },
    AppointmentSeed { day_offset: 2, hour: 10, minute: 30, duration_minutes: 120, client_idx: 10, carer_idx: 2, service_slug: "social-support", suburb: "Paddington", status: "confirmed", notes: None },
    AppointmentSeed { day_offset: 2, hour: 14, minute: 15, duration_minutes: 60, client_idx: 8, carer_idx: 1, service_slug: "meal-preparation", suburb: "Rosebery", status: "confirmed", notes: None },
    AppointmentSeed { day_offset: 3, hour: 9, minute: 30, duration_minutes: 60, client_idx: 11, carer_idx: 3, service_slug: "respite-care", suburb: "Alexandria", status: "confirmed", notes: None },
    AppointmentSeed { day_offset: 3, hour: 12, minute: 0, duration_minutes: 60, client_idx: 0, carer_idx: 0, service_slug: "personal-care", suburb: "Randwick", status: "pending", notes: Some("Second weekly visit.") },
    AppointmentSeed { day_offset: 4, hour: 9, minute: 0, duration_minutes: 60, client_idx: 1, carer_idx: 1, service_slug: "domestic-assistance", suburb: "Marrickville", status: "confirmed", notes: None },
    AppointmentSeed { day_offset: 4, hour: 11, minute: 30, duration_minutes: 120, client_idx: 2, carer_idx: 2, service_slug: "social-support", suburb: "Leichhardt", status: "confirmed", notes: None },
];

const DRAFTS: [(&str, &str, &str, &str, &str); 3] = [
    (
        "preparing-for-a-home-care-assessment",
        "Preparing for a home care assessment",
        "Health & Wellness",
        "in_review",
        "2027-01-06",
    ),
    (
        "supporting-a-parent-through-respite-care",
        "Supporting a parent through respite care",
        "Respite",
        "scheduled",
        "2027-01-02",
    ),
    (
        "five-questions-to-ask-before-choosing-a-provider",
        "Five questions to ask before choosing a provider",
        "Caregiver",
        "draft",
        "2027-01-12",
    ),
];

fn parse_date(value: &str) -> Result<NaiveDate> {
    NaiveDate::parse_from_str(value, "%Y-%m-%d")
        .with_context(|| format!("invalid date in seed data: {value}"))
}

fn blog_intro() -> &'static str {
    "Health issues rarely appear overnight—they build quietly over time. A small rise in blood pressure, a missed medication, or subtle fatigue can be early signs of something serious. But traditional care often reacts after problems occur. Proactive monitoring changes that story, helping people stay one step ahead of health challenges before they become crises."
}

fn blog_content(slug: &str) -> Value {
    match slug {
        "stay-ahead-of-health-challenges-with-proactive-monitoring" => {
            let intro = blog_intro();
            json!([
                { "type": "heading", "text": "Introduction" },
                { "type": "paragraph", "segments": [{ "text": intro }] },
                { "type": "heading", "text": "Sign 1: Subtle Changes Go Unnoticed" },
                { "type": "paragraph", "segments": [{ "text": intro }] },
                { "type": "heading", "text": "Sign 2: Reactive Care Is Costly" },
                {
                    "type": "paragraph",
                    "segments": [
                        { "text": "Emergency visits and hospital readmissions often result from delayed responses.\nBy catching issues early, " },
                        { "text": "proactive monitoring", "bold": true },
                        { "text": " reduces both medical costs and emotional stress, turning healthcare into a process of prevention rather than rescue." }
                    ]
                },
                {
                    "type": "image",
                    "src": "/blog/proactive-monitoring-inline.jpg",
                    "alt": "Older woman embracing her carer in a bright kitchen while holding a bag of fresh fruit"
                },
                { "type": "heading", "text": "Sign 3: Patients Want Control" },
                {
                    "type": "paragraph",
                    "segments": [
                        { "text": "Many people with chronic conditions feel disconnected from their care, unsure of what’s working.\nReal-time updates and personalized insights help patients make informed choices daily—creating confidence, independence, and a stronger sense of partnership with their care team." }
                    ]
                }
            ])
        }
        "your-guide-to-smarter-safer-long-term-care" => json!([
            { "type": "heading", "text": "Introduction" },
            {
                "type": "paragraph",
                "segments": [
                    { "text": "Planning for long-term care can feel overwhelming, especially when needs change gradually. A clear, considered plan helps you and your family make confident decisions that protect comfort, independence and quality of life." }
                ]
            },
            { "type": "heading", "text": "Start With an Open Conversation" },
            {
                "type": "paragraph",
                "segments": [
                    { "text": "Talk openly about what matters most—where you want to live, the routines that bring comfort and the support you are comfortable accepting.\nEarly conversations make it easier to align family, carers and health professionals around the same goals." }
                ]
            },
            { "type": "heading", "text": "Choose Support That Adapts With You" },
            {
                "type": "paragraph",
                "segments": [
                    { "text": "Long-term care works best when it grows with your needs. " },
                    { "text": "Flexible, personalised care", "bold": true },
                    { "text": " can begin with a little help at home and expand when circumstances change, so you never feel over-supported or under-prepared." }
                ]
            },
            {
                "type": "image",
                "src": "/home/choose.jpg",
                "alt": "Support worker talking with an older woman in her home"
            },
            { "type": "heading", "text": "Review and Refine as Needs Change" },
            {
                "type": "paragraph",
                "segments": [
                    { "text": "Revisit your plan regularly with your care team. Small adjustments—new routines, extra support or different services—can make a meaningful difference and give everyone peace of mind." }
                ]
            }
        ]),
        "from-data-action-chronic-care-more-effective" => json!([
            { "type": "heading", "text": "Introduction" },
            {
                "type": "paragraph",
                "segments": [
                    { "text": "Chronic conditions don’t pause, and neither should the care around them. Consistent monitoring and clear communication help turn scattered health details into practical actions that keep people well at home." }
                ]
            },
            { "type": "heading", "text": "See the Whole Picture" },
            {
                "type": "paragraph",
                "segments": [
                    { "text": "Blood pressure, medication timing, sleep and mood all tell part of the story. When these insights are recorded simply and shared with the right people, patterns emerge that might otherwise go unnoticed." }
                ]
            },
            { "type": "heading", "text": "Turn Insights Into Action" },
            {
                "type": "paragraph",
                "segments": [
                    { "text": "Data is only useful when it leads to change. " },
                    { "text": "Small, consistent adjustments", "bold": true },
                    { "text": " to medication routines, movement, meals and daily habits can improve comfort and reduce the risk of avoidable hospital visits." }
                ]
            },
            {
                "type": "image",
                "src": "/home/cta.jpg",
                "alt": "Health professional reviewing a care plan with an older man at home"
            },
            { "type": "heading", "text": "Keep the Person at the Centre" },
            {
                "type": "paragraph",
                "segments": [
                    { "text": "Numbers never replace conversation. The most effective chronic care combines reliable information with listening, shared decision-making and support that respects each person’s goals and preferences." }
                ]
            }
        ]),
        other => {
            tracing::warn!(slug = other, "unknown seed blog slug; using empty content");
            json!([])
        }
    }
}

fn sydney_at(tz: Tz, date: NaiveDate, hour: u32, minute: u32) -> Result<DateTime<Utc>> {
    sydney_local_to_utc(date, hour, minute, tz)
        .ok_or_else(|| anyhow!("could not resolve Sydney local time {date} {hour:02}:{minute:02}"))
}

#[tokio::main]
async fn main() -> Result<()> {
    load_dotenv();
    init_tracing();
    let config = Config::from_env()?;

    let pool = connect_with_retry(&config.database_url).await?;
    run_migrations(&pool).await?;
    seed(&pool, &config).await?;
    tracing::info!("seed completed");
    Ok(())
}

async fn seed(pool: &sqlx::PgPool, config: &Config) -> Result<()> {
    let tz = config.app_timezone;
    let now = Utc::now();
    let today = now.with_timezone(&tz).date_naive();
    let monday = week_start(today);

    // ---------- Staff ----------
    let admin_id = uid(STAFF_BASE, 1);
    let password = config.seed_admin_password.clone();
    let password_hash = tokio::task::spawn_blocking(move || hash_password(&password)).await??;
    sqlx::query(
        r#"
        INSERT INTO staff_users (id, name, email, role, password_hash, is_active)
        VALUES ($1, $2, $3, 'admin', $4, TRUE)
        ON CONFLICT (id) DO UPDATE
        SET name = EXCLUDED.name,
            email = EXCLUDED.email,
            role = 'admin',
            password_hash = EXCLUDED.password_hash,
            is_active = TRUE,
            updated_at = NOW()
        "#,
    )
    .bind(admin_id)
    .bind(&config.seed_admin_name)
    .bind(config.seed_admin_email.trim().to_lowercase())
    .bind(&password_hash)
    .execute(pool)
    .await?;

    // ---------- Carers ----------
    for (idx, (name, role)) in CARERS.iter().enumerate() {
        sqlx::query(
            r#"
            INSERT INTO carers (id, name, role, is_active)
            VALUES ($1, $2, $3, TRUE)
            ON CONFLICT (id) DO UPDATE
            SET name = EXCLUDED.name, role = EXCLUDED.role, is_active = TRUE, updated_at = NOW()
            "#,
        )
        .bind(uid(CARER_BASE, idx as u128 + 1))
        .bind(*name)
        .bind(*role)
        .execute(pool)
        .await?;
    }

    // ---------- Services & help items ----------
    for (idx, service) in SERVICES.iter().enumerate() {
        let service_id = uid(SERVICE_BASE, idx as u128 + 1);
        sqlx::query(
            r#"
            INSERT INTO services (
                id, slug, number, category, title, description, about, icon, image,
                image_alt, help_max_width, active_clients, weekly_hours, capacity, trend, is_active
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, TRUE)
            ON CONFLICT (id) DO UPDATE
            SET slug = EXCLUDED.slug,
                number = EXCLUDED.number,
                category = EXCLUDED.category,
                title = EXCLUDED.title,
                description = EXCLUDED.description,
                about = EXCLUDED.about,
                icon = EXCLUDED.icon,
                image = EXCLUDED.image,
                image_alt = EXCLUDED.image_alt,
                help_max_width = EXCLUDED.help_max_width,
                active_clients = EXCLUDED.active_clients,
                weekly_hours = EXCLUDED.weekly_hours,
                capacity = EXCLUDED.capacity,
                trend = EXCLUDED.trend,
                is_active = TRUE,
                updated_at = NOW()
            "#,
        )
        .bind(service_id)
        .bind(service.slug)
        .bind(service.number)
        .bind(service.category)
        .bind(service.title)
        .bind(service.description)
        .bind(service.about)
        .bind(service.icon)
        .bind(service.image)
        .bind(service.image_alt)
        .bind(service.help_max_width)
        .bind(service.active_clients)
        .bind(service.weekly_hours)
        .bind(service.capacity)
        .bind(service.trend)
        .execute(pool)
        .await?;

        for (pos, text) in service.help_items.iter().enumerate() {
            sqlx::query(
                r#"
                INSERT INTO service_help_items (id, service_id, position, text)
                VALUES ($1, $2, $3, $4)
                ON CONFLICT (id) DO UPDATE
                SET service_id = EXCLUDED.service_id,
                    position = EXCLUDED.position,
                    text = EXCLUDED.text
                "#,
            )
            .bind(uid(
                HELP_BASE,
                (idx as u128) * 100 + pos as u128 + 1,
            ))
            .bind(service_id)
            .bind(pos as i32)
            .bind(*text)
            .execute(pool)
            .await?;
        }
    }

    let service_id_for = |slug: &str| -> Uuid {
        SERVICES
            .iter()
            .position(|service| service.slug == slug)
            .map(|idx| uid(SERVICE_BASE, idx as u128 + 1))
            .unwrap_or_else(|| uid(SERVICE_BASE, 1))
    };

    // ---------- Daily care hours ----------
    for (pos, (day, planned, delivered)) in WEEKLY_HOURS.iter().enumerate() {
        sqlx::query(
            r#"
            INSERT INTO daily_care_hours (day, position, planned, delivered)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (day) DO UPDATE
            SET position = EXCLUDED.position, planned = EXCLUDED.planned, delivered = EXCLUDED.delivered
            "#,
        )
        .bind(*day)
        .bind(pos as i32)
        .bind(*planned)
        .bind(*delivered)
        .execute(pool)
        .await?;
    }

    // ---------- Clients ----------
    for (idx, client) in CLIENTS.iter().enumerate() {
        let joined_at = sydney_at(tz, parse_date(client.joined_date)?, 9, 0)?;
        let review_date = client.review_date.map(parse_date).transpose()?;
        sqlx::query(
            r#"
            INSERT INTO clients (
                id, first_name, last_name, date_of_birth, email, phone, suburb,
                service_id, carer_id, status, joined_at, review_date
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            ON CONFLICT (id) DO NOTHING
            "#,
        )
        .bind(uid(CLIENT_BASE, idx as u128 + 1))
        .bind(client.first_name)
        .bind(client.last_name)
        .bind(parse_date(client.date_of_birth)?)
        .bind(client.email)
        .bind(client.phone)
        .bind(client.suburb)
        .bind(service_id_for(client.service_slug))
        .bind(uid(CARER_BASE, client.carer_idx as u128 + 1))
        .bind(client.status)
        .bind(joined_at)
        .bind(review_date)
        .execute(pool)
        .await?;
    }

    // ---------- Referrals + initial events ----------
    for (idx, referral) in REFERRALS.iter().enumerate() {
        let referral_id = uid(REFERRAL_BASE, idx as u128 + 1);
        let reference = format!("REF-{}", 2041 - idx as i32);
        let received_date = today + Duration::days(referral.days_offset);
        let received_at = sydney_at(tz, received_date, referral.hour, referral.minute)?;
        let service_id = service_id_for(referral.service_slug);

        sqlx::query(
            r#"
            INSERT INTO referrals (
                id, ref, client_name, phone, contact_email, suburb, service_id,
                referrer, received_at, status, note
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
            ON CONFLICT (id) DO NOTHING
            "#,
        )
        .bind(referral_id)
        .bind(&reference)
        .bind(referral.client_name)
        .bind(referral.phone)
        .bind(referral.email)
        .bind(referral.suburb)
        .bind(service_id)
        .bind(referral.referrer)
        .bind(received_at)
        .bind(referral.status)
        .bind(referral.note)
        .execute(pool)
        .await?;

        sqlx::query(
            r#"
            INSERT INTO referral_events (
                id, referral_id, event_type, from_status, to_status, metadata, created_at
            )
            VALUES ($1, $2, 'created', NULL, 'new', $3, $4)
            ON CONFLICT (id) DO NOTHING
            "#,
        )
        .bind(uid(REFERRAL_EVENT_BASE, idx as u128 + 1))
        .bind(referral_id)
        .bind(json!({ "source": "seed" }))
        .bind(received_at)
        .execute(pool)
        .await?;
    }

    // ---------- Appointments (current week, Sydney) ----------
    for (idx, appointment) in APPOINTMENTS.iter().enumerate() {
        let date = monday + Duration::days(appointment.day_offset);
        let starts_at = sydney_at(tz, date, appointment.hour, appointment.minute)?;
        sqlx::query(
            r#"
            INSERT INTO appointments (
                id, client_id, carer_id, service_id, starts_at, duration_minutes,
                suburb, status, notes
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            ON CONFLICT (id) DO NOTHING
            "#,
        )
        .bind(uid(APPT_BASE, idx as u128 + 1))
        .bind(uid(CLIENT_BASE, appointment.client_idx as u128 + 1))
        .bind(uid(CARER_BASE, appointment.carer_idx as u128 + 1))
        .bind(service_id_for(appointment.service_slug))
        .bind(starts_at)
        .bind(appointment.duration_minutes)
        .bind(appointment.suburb)
        .bind(appointment.status)
        .bind(appointment.notes)
        .execute(pool)
        .await?;
    }

    // ---------- Blog posts (published) ----------
    struct PublishedSeed {
        slug: &'static str,
        title: &'static str,
        subtitle: &'static str,
        category: &'static str,
        published: &'static str,
        article: &'static str,
        image: &'static str,
        alt: &'static str,
    }
    let published = [
        PublishedSeed {
            slug: "stay-ahead-of-health-challenges-with-proactive-monitoring",
            title: "Stay Ahead of Health Challenges with Proactive Monitoring",
            subtitle: "Recognizing when your loved one needs more support—without guilt, fear, or uncertainty.",
            category: "Memory&Dementia",
            published: "2026-12-10",
            article: "2025-02-10",
            image: "/blog/proactive-monitoring.jpg",
            alt: "Carer supporting an older man seated on the edge of his bed beside a wheelchair",
        },
        PublishedSeed {
            slug: "your-guide-to-smarter-safer-long-term-care",
            title: "Your Guide to Smarter, Safer Long-Term Care",
            subtitle: "Practical steps to plan ahead, choose the right support and feel confident about the road ahead.",
            category: "Health&Wellness",
            published: "2026-12-14",
            article: "2026-12-14",
            image: "/blog/long-term-care.jpg",
            alt: "Caregiver helping an older woman using a walker in a bright kitchen",
        },
        PublishedSeed {
            slug: "from-data-action-chronic-care-more-effective",
            title: "From Data Action: Chronic Care More Effective",
            subtitle: "How everyday insights and timely adjustments can turn chronic condition management into confident, day-to-day care.",
            category: "Caregiver",
            published: "2026-12-20",
            article: "2026-12-20",
            image: "/blog/chronic-care.jpg",
            alt: "Doctor speaking with a patient during an in-home consultation",
        },
    ];

    for (idx, post) in published.iter().enumerate() {
        let content = blog_content(post.slug);
        sqlx::query(
            r#"
            INSERT INTO blog_posts (
                id, slug, title, subtitle, category, image, alt, author_name, author_avatar,
                published_date, article_date, content, status
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, 'Stephen Onyekwere', '/blog/author-stephen-onyekwere.jpg', $8, $9, $10, 'published')
            ON CONFLICT (id) DO UPDATE
            SET slug = EXCLUDED.slug,
                title = EXCLUDED.title,
                subtitle = EXCLUDED.subtitle,
                category = EXCLUDED.category,
                image = EXCLUDED.image,
                alt = EXCLUDED.alt,
                author_name = EXCLUDED.author_name,
                author_avatar = EXCLUDED.author_avatar,
                published_date = EXCLUDED.published_date,
                article_date = EXCLUDED.article_date,
                content = EXCLUDED.content,
                status = 'published',
                updated_at = NOW()
            "#,
        )
        .bind(uid(POST_BASE, idx as u128 + 1))
        .bind(post.slug)
        .bind(post.title)
        .bind(post.subtitle)
        .bind(post.category)
        .bind(post.image)
        .bind(post.alt)
        .bind(parse_date(post.published)?)
        .bind(parse_date(post.article)?)
        .bind(content)
        .execute(pool)
        .await?;
    }

    // ---------- Drafts / pipeline ----------
    for (idx, (slug, title, category, status, due)) in DRAFTS.iter().enumerate() {
        sqlx::query(
            r#"
            INSERT INTO blog_posts (
                id, slug, title, subtitle, category, image, alt, author_name, author_avatar,
                content, status, owner_name, due_date
            )
            VALUES ($1, $2, $3, '', $4, '', '', 'Sydney Care Services', '', '[]'::jsonb, $5, $6, $7)
            ON CONFLICT (id) DO UPDATE
            SET slug = EXCLUDED.slug,
                title = EXCLUDED.title,
                category = EXCLUDED.category,
                status = EXCLUDED.status,
                owner_name = EXCLUDED.owner_name,
                due_date = EXCLUDED.due_date,
                updated_at = NOW()
            "#,
        )
        .bind(uid(POST_BASE, 101 + idx as u128))
        .bind(*slug)
        .bind(*title)
        .bind(*category)
        .bind(*status)
        .bind(if *status == "draft" {
            "Stephen Onyekwere"
        } else {
            "Amara Okafor"
        })
        .bind(parse_date(due)?)
        .execute(pool)
        .await?;
    }

    // ---------- Notifications ----------
    let seed_notifications: [(&str, &str, &str, &str, i64, Uuid); 3] = [
        (
            "referral",
            "New referral received",
            "Margaret Whitfield · Personal Care Assistance",
            "referral",
            10,
            uid(REFERRAL_BASE, 1),
        ),
        (
            "appointment",
            "Visit needs confirmation",
            "Rosa Napolitano · 12:30 pm",
            "appointment",
            60,
            uid(APPT_BASE, 3),
        ),
        (
            "client",
            "Care plan review due",
            "Nancy Zhao · review scheduled 6 Jan",
            "client",
            180,
            uid(CLIENT_BASE, 9),
        ),
    ];

    for (idx, (kind, title, body, related_type, minutes_ago, related_id)) in
        seed_notifications.iter().enumerate()
    {
        let created_at = now - Duration::minutes(*minutes_ago);
        sqlx::query(
            r#"
            INSERT INTO notifications (id, type, title, body, related_type, related_id, created_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            ON CONFLICT (id) DO NOTHING
            "#,
        )
        .bind(uid(NOTIF_BASE, idx as u128 + 1))
        .bind(*kind)
        .bind(*title)
        .bind(*body)
        .bind(*related_type)
        .bind(*related_id)
        .bind(created_at)
        .execute(pool)
        .await?;
    }

    // ---------- Sequence alignment ----------
    sqlx::query_scalar::<_, i64>(
        r#"
        SELECT setval(
            'referrals_ref_seq',
            GREATEST(
                COALESCE((
                    SELECT MAX((regexp_replace(ref, '^REF-', ''))::bigint)
                    FROM referrals
                    WHERE ref ~ '^REF-[0-9]+$'
                ), 2041),
                (SELECT CASE WHEN is_called THEN last_value ELSE 0 END FROM referrals_ref_seq),
                2041
            ),
            TRUE
        )
        "#,
    )
    .fetch_one(pool)
    .await?;

    Ok(())
}
