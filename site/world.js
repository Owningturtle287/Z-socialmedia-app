import { getAccount, getPost, getTopic } from './simulation.js';

const maxAge = 14 * 24 * 60 * 60 * 1000;
const validId = id => typeof id === 'string' && /^[a-z0-9-]{3,70}$/.test(id);

export function storyRecord(story) {
  if (!story || !validId(story.id) || !getTopic(story.topic)) return null;
  if (typeof story.title !== 'string' || !story.title.trim() || story.title.length > 300) return null;
  if (typeof story.publisher !== 'string' || !story.publisher.trim() || story.publisher.length > 45) return null;
  if (typeof story.url !== 'string' || story.url.length > 2000 || !Number.isFinite(story.publishedAt)) return null;
  try {
    const url = new URL(story.url);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    return { id: story.id, title: story.title.trim(), publisher: story.publisher.trim(), topic: story.topic, publishedAt: story.publishedAt, url: url.href };
  } catch {
    return null;
  }
}

export function readWorld(payload) {
  const stories = Array.isArray(payload?.stories) ? payload.stories.map(storyRecord).filter(Boolean).slice(0, 80) : [];
  const generated = Array.isArray(payload?.posts) ? payload.posts.filter(post =>
    validId(post?.id) && typeof post?.text === 'string' && post.text.trim() && post.text.length <= 280 &&
    getAccount(post.author)?.bot && Number.isFinite(post.time),
  ).slice(0, 160) : [];
  return {
    stories: [...new Map(stories.map(story => [story.id, story])).values()],
    posts: generated,
    updated: Number.isFinite(payload?.updated) ? payload.updated : null,
  };
}

export function ingestWorld(state, input, now = Date.now()) {
  const { stories, posts, updated } = readWorld(input);
  const known = new Set(state.posts.map(post => post.id));
  const newPosts = [];
  for (const incoming of posts.slice().sort((a, b) => a.time - b.time)) {
    const id = 'news-' + incoming.id;
    if (known.has(id) || now - incoming.time > maxAge || incoming.time - now > 10 * 60000) continue;
    const source = storyRecord(incoming.source) ?? stories.find(item => item.id === incoming.story);
    const parent = validId(incoming.parent) && known.has('news-' + incoming.parent) ? 'news-' + incoming.parent : null;
    if (incoming.parent && !parent) continue;
    const topic = source?.topic ?? getPost(state, parent)?.topic ?? getTopic(incoming.topic)?.id ?? null;
    const post = { id, author: incoming.author, text: incoming.text.trim(), topic, parent, media: null, source, time: incoming.time, generated: true };
    state.posts.push(post);
    newPosts.push(post);
    known.add(id);
  }
  return { stories, updated, newPosts };
}

export function rankedNews(stories, state, activity, now = Date.now()) {
  const engagement = new Map();
  for (const post of state.posts) {
    if (!post.source || now - post.time > maxAge) continue;
    const stats = activity.get(post.id);
    const score = stats ? 3 + stats.view.length * 0.15 + stats.like.length + stats.repost.length * 2 + stats.reply.length * 2 : 0;
    engagement.set(post.source.id, (engagement.get(post.source.id) ?? 0) + score);
  }
  return [...stories]
    .map(story => {
      const hours = Math.max(0, (now - story.publishedAt) / 3600000);
      const score = (24 + Math.min(engagement.get(story.id) ?? 0, 35)) / (1 + hours / 28);
      return { ...story, score };
    })
    .sort((a, b) => b.score - a.score || b.publishedAt - a.publishedAt);
}
