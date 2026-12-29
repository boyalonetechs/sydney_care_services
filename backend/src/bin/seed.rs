use anyhow::{Context, Result};
use chrono::NaiveDate;
use serde_json::{json, Value};
use sydney_care_backend::config::{load_dotenv, Config};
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
const POST_BASE: u128 = 0x7777_7777_7777_7777_8777_0000_0000_0000;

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
    },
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
                image_alt, help_max_width, is_active
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, TRUE)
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
            .bind(uid(HELP_BASE, (idx as u128) * 100 + pos as u128 + 1))
            .bind(service_id)
            .bind(pos as i32)
            .bind(*text)
            .execute(pool)
            .await?;
        }
    }

    // ---------- Blog posts (published catalog content) ----------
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
