pub struct ContentMetrics {
    pub published_count: usize,
    pub pipeline_count: usize,
    pub monthly_readers: &'static str,
    pub avg_read_time: &'static str,
}

pub fn metrics(published_count: usize, pipeline_count: usize) -> ContentMetrics {
    ContentMetrics {
        published_count,
        pipeline_count,
        monthly_readers: "4.2k",
        avg_read_time: "3m 18s",
    }
}
