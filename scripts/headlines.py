import concurrent.futures
import email.utils
import hashlib
import html
import json
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

feeds = [
    ("BBC News", "world", "https://feeds.bbci.co.uk/news/world/rss.xml"),
    ("BBC News", "tech", "https://feeds.bbci.co.uk/news/technology/rss.xml"),
    ("BBC News", "culture", "https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml"),
    ("NPR", "world", "https://feeds.npr.org/1004/rss.xml"),
    ("NPR", "science", "https://feeds.npr.org/1007/rss.xml"),
    ("NASA", "science", "https://www.nasa.gov/news-release/feed/"),
]

now = int(time.time() * 1000)


def read_feed(feed):
    publisher, topic, feed_url = feed
    request = urllib.request.Request(feed_url, headers={"User-Agent": "Z-Social/2.0 (public headline links)"})
    try:
        with urllib.request.urlopen(request, timeout=14) as response:
            data = response.read(1_500_000)
        doc = ET.fromstring(data)
    except (OSError, ET.ParseError) as error:
        print(f"{publisher} {topic} feed unavailable: {error}", file=sys.stderr)
        return []

    records = []
    for item in doc.findall(".//item")[:30]:
        title = " ".join(html.unescape(item.findtext("title") or "").split())
        link = (item.findtext("link") or "").strip()
        parsed = urllib.parse.urlsplit(link)
        if not title or len(title) > 300 or parsed.scheme not in {"http", "https"} or not parsed.hostname:
            continue
        if parsed.username or parsed.password:
            continue
        try:
            published = int(email.utils.parsedate_to_datetime(item.findtext("pubDate") or "").timestamp() * 1000)
        except (TypeError, ValueError, AttributeError, OverflowError, OSError):
            continue
        if published < now - 7 * 86_400_000 or published > now + 3_600_000:
            continue

        query = urllib.parse.parse_qsl(parsed.query, keep_blank_values=True)
        clean_query = [(key, value) for key, value in query if not key.startswith("utm_") and key not in {"at_medium", "at_campaign", "ftag"}]
        url = urllib.parse.urlunsplit(("https", parsed.netloc, parsed.path, urllib.parse.urlencode(clean_query), ""))
        digest = hashlib.sha256(url.encode()).hexdigest()[:16]
        records.append({"id": "story-" + digest, "title": title, "publisher": publisher, "topic": topic,
                        "publishedAt": published, "url": url})
    return records


with concurrent.futures.ThreadPoolExecutor(max_workers=len(feeds)) as executor:
    results = [story for batch in executor.map(read_feed, feeds) for story in batch]

stories = sorted(results, key=lambda story: story["publishedAt"], reverse=True)
unique = {story["id"]: story for story in reversed(stories)}
ranked = sorted(unique.values(), key=lambda story: story["publishedAt"], reverse=True)
print(json.dumps(ranked[:70], ensure_ascii=False))
