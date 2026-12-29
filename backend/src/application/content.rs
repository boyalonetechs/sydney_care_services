use crate::application::catalog::PostRecord;
use serde_json::Value;

pub struct ContentMetrics {
    pub published_count: usize,
    pub pipeline_count: usize,
    pub published_words: usize,
    pub avg_read_time: String,
}

fn collect_text(value: &Value, parts: &mut Vec<String>) {
    match value {
        Value::Array(items) => {
            for item in items {
                collect_text(item, parts);
            }
        }
        Value::Object(map) => {
            for (key, item) in map {
                if key == "text" {
                    if let Value::String(text) = item {
                        parts.push(text.clone());
                    }
                } else {
                    collect_text(item, parts);
                }
            }
        }
        _ => {}
    }
}

pub fn count_words(content: &Value) -> usize {
    let mut parts = Vec::new();
    collect_text(content, &mut parts);
    parts
        .iter()
        .map(|text| text.split_whitespace().count())
        .sum()
}

fn format_read_time(seconds: u64) -> String {
    if seconds < 60 {
        format!("{seconds}s")
    } else {
        format!("{}m {:02}s", seconds / 60, seconds % 60)
    }
}

/// Derives content metrics from the real blog rows. Reading time assumes an
/// average adult reading pace of 200 words per minute.
pub fn metrics(published: &[PostRecord], pipeline_count: usize) -> ContentMetrics {
    let published_words: usize = published
        .iter()
        .map(|post| count_words(&post.content))
        .sum();
    let published_count = published.len();
    let avg_read_time = if published_count == 0 {
        "—".to_string()
    } else {
        let avg_words = published_words as f64 / published_count as f64;
        let seconds = ((avg_words / 200.0) * 60.0).round() as u64;
        format_read_time(seconds.max(1))
    };

    ContentMetrics {
        published_count,
        pipeline_count,
        published_words,
        avg_read_time,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn counts_only_visible_text_nodes() {
        let content = serde_json::json!([
            { "type": "heading", "text": "A clear heading" },
            {
                "type": "paragraph",
                "segments": [
                    { "text": "Four words right here.", "bold": true },
                    { "text": "Two more" }
                ]
            },
            { "type": "image", "src": "/ignored/path.jpg", "alt": "ignored alt words" }
        ]);
        assert_eq!(count_words(&content), 9);
    }

    #[test]
    fn formats_average_read_time() {
        assert_eq!(format_read_time(45), "45s");
        assert_eq!(format_read_time(198), "3m 18s");
        assert_eq!(format_read_time(120), "2m 00s");
    }
}
