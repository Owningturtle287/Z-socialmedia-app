import { bots, topics, visitor } from './community.js';
import {
  advanceCommunity, alerts, feed, getAccount, getPost, getTopic, hasAction, indexActivity, limit,
  newState, openCommunityVisit, publish, recordAction, releasePost, reservePost, toggleAction, trending,
} from './simulation.js';
import { icon } from './icons.js';
import { bannerStyle, portrait } from './portrait.js';
import { applyTurn, planTurn } from './agent.js';
import { loadDeviceModel, runDeviceModel } from './device-model.js';
import { ingestWorld, rankedNews } from './world.js';

const storageKey = 'z-social-state-v1';
const worldKey = 'z-social-news-v2';
const pageSize = 32;
const main = document.querySelector('#main');
const sidebar = document.querySelector('#sidebar');
const mobileNav = document.querySelector('#mobile-nav');
const rail = document.querySelector('#right-rail');
const dialog = document.querySelector('#dialog');
const toastElement = document.querySelector('#toast');
const emoji = ['✨', '🫠', '🫶', '😭', '👀', '💀', '💚', '🎧', '📸', '🌙', '🪩', '🫡'];
const nav = [
  ['home', 'Home', 'home'],
  ['explore', 'Explore', 'compass'],
  ['news', 'News', 'news'],
  ['notifications', 'Notifications', 'bell'],
  ['bookmarks', 'Bookmarks', 'bookmark'],
  ['profile/you', 'Profile', 'user'],
  ['settings', 'Settings', 'gear'],
];

let state = loadState();
let snapshot = initWorld();
let modelState = { status: 'idle', progress: 0, error: '' };
let modelBusy = false;
let requestedReplies = [];
const sessions = new Map();
let nextVisit = 0;
let nextModelTurn = Date.now() + 32000;
let lastMovement = 0;
let lastTrendSync = 0;
let saveTimer;
let activity = indexActivity(state);
let route = readRoute();
let search = route[0] === 'explore' ? route[1] ?? '' : '';
let composeDraft = '';
let composeMedia = null;
let postMenu = null;
let toastTimer;
const pending = new Set();
let refreshInFlight = false;
let lastRefresh = 0;
let wasDownFeed = false;
let topWheelAt = 0;
let pullStart = null;
let pullDistance = 0;
let storageWarning = false;
let previousRoute = '#home';

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved?.version === 1 && Array.isArray(saved.posts) && Array.isArray(saved.actions)) return saved;
  } catch {
    // The simulation can still run with in-memory state.
  }
  return newState();
}

function initWorld() {
  const embedded = document.querySelector('#z-world')?.textContent;
  try {
    const cached = JSON.parse(localStorage.getItem(worldKey));
    const payload = embedded ? JSON.parse(embedded) : null;
    return ingestWorld(state, (payload?.updated ?? 0) >= (cached?.updated ?? 0) ? payload : cached);
  } catch {
    return ingestWorld(state, null);
  }
}

function save({ flush = false } = {}) {
  clearTimeout(saveTimer);
  saveTimer = undefined;
  if (!flush && !tabActive()) return true;
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    storageWarning = false;
    return true;
  } catch {
    if (!storageWarning) toast('Browser storage is full or unavailable. New activity may be lost on reload.');
    storageWarning = true;
    return false;
  }
}

function scheduleSave() {
  saveTimer ??= setTimeout(save, 850);
}

function esc(value = '') {
  const replacements = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, character => replacements[character]);
}

function readRoute() {
  try {
    const path = location.hash.slice(1).split('/').map(decodeURIComponent);
    return path[0] ? path : ['home'];
  } catch {
    return ['home'];
  }
}

function href(...parts) {
  return '#' + parts.map(encodeURIComponent).join('/');
}

function visit(...parts) {
  const url = href(...parts);
  if (location.hash === url) render();
  else location.hash = url;
}

function atlas(index) {
  return '--tile-x:' + (index % 4) / 3 * 100 + '%;--tile-y:' + Math.floor(index / 4) / 3 * 100 + '%';
}

function avatar(account, size = '', linked = false) {
  const art = account.art === 'illustrated'
    ? '<span class="avatar avatar-illustrated ' + size + '" aria-hidden="true">' + portrait(account.avatar) + '</span>'
    : '<span class="avatar ' + size + '" style="' + atlas(account.avatar) + '" aria-hidden="true"></span>';
  return linked ? '<a class="avatar-link" href="' + href('profile', account.id) + '" aria-label="' + esc(account.name) + ' profile">' + art + '</a>' : art;
}

function botLabel(account) {
  return account.bot ? '<span class="bot-label" title="Simulated account">BOT</span>' : '';
}

function relative(time) {
  const minutes = Math.max(0, Math.floor((Date.now() - time) / 60000));
  if (minutes === 0) return 'now';
  if (minutes < 60) return minutes + 'm';
  if (minutes < 1440) return Math.floor(minutes / 60) + 'h';
  return Math.floor(minutes / 1440) + 'd';
}

function numberOf(count, noun) {
  return count + ' ' + (count === 1 ? noun : noun + 's');
}

function button(glyph, label, action, id = '', classes = '') {
  return '<button type="button" class="icon-button ' + classes + '" data-action="' + action + '" data-id="' +
    esc(id) + '" aria-label="' + esc(label) + '" title="' + esc(label) + '">' + icon(glyph) + '</button>';
}

function rawText(text) {
  return esc(text).replace(/#[a-z0-9_]+/gi, tag => {
    const topic = topics.find(item => '#' + item.tag.toLowerCase() === tag.toLowerCase());
    return topic ? '<a class="hashtag" href="' + href('topic', topic.id) + '">' + tag + '</a>' : tag;
  });
}

function mediaSrc(media) {
  if (media === 'after-hours') return './assets/after-hours.webp';
  if (/^data:image\/webp;base64,[a-z0-9+/=]+$/i.test(media)) return media;
  return null;
}

function empty(glyph, title, message, link = '') {
  return '<div class="empty"><span class="empty-icon">' + icon(glyph, 24) + '</span><h2>' + title + '</h2><p>' + message + '</p>' + link + '</div>';
}

function links(items, selected) {
  return '<nav class="tabs" aria-label="Filter">' + items.map(([label, url, value]) =>
    '<a class="' + (selected === value ? 'selected' : '') + '" ' + (selected === value ? 'aria-current="page"' : '') +
    ' href="' + url + '">' + label + '</a>').join('') + '</nav>';
}

function liveBadge() {
  return '<a class="live-badge ' + (!state.running ? 'paused' : '') + '" href="#settings"><i></i>' +
    (state.running ? 'SIM LIVE' : 'SIM PAUSED') + '</a>';
}

function header(title, { back = false, aside = '' } = {}) {
  return '<header class="page-head"><div class="head-title">' +
    (back ? button('back', 'Go back', 'back') : '<a class="mobile-brand" href="#home" aria-label="Z home"><img src="./assets/z.svg" alt=""></a>') +
    '<h1>' + esc(title) + '</h1></div>' + aside + '</header>';
}

function searchForm(variant) {
  return '<form class="search-form ' + variant + '" role="search">' + icon('search', 20) +
    '<input aria-label="Search Z" name="query" type="search" placeholder="Search Z" value="' +
    esc(variant === 'explore-search' ? search : '') + '" autocomplete="off"></form>';
}

function navLink(item, compact = false) {
  const [path, label, glyph] = item;
  const active = route.join('/') === path || (path !== 'profile/you' && route[0] === path);
  const unread = path === 'notifications' && alerts(state).some(alert => alert.time > (state.alertsSeen ?? 0));
  return '<a class="nav-item ' + (active ? 'active' : '') + '" href="#' + path + '"' +
    (active ? ' aria-current="page"' : '') + ' title="' + label + '"' + (compact ? ' aria-label="' + label + '"' : '') +
    '><span class="nav-icon">' + icon(glyph, 22) + (unread ? '<i class="unread"></i>' : '') + '</span>' +
    (compact ? '' : '<span class="nav-label">' + label + '</span>') + '</a>';
}

function renderNavigation() {
  sidebar.innerHTML = '<div class="sidebar-inner"><a class="brand" href="#home" aria-label="Z home"><img src="./assets/z.svg" alt="">' +
    '<span>Z<span class="brand-caption">SOCIAL</span></span></a><nav class="nav-list" aria-label="Main">' + nav.map(item => navLink(item)).join('') +
    '</nav><button type="button" class="primary new-post" data-action="compose">' + icon('plus', 20) + '<span>New post</span></button>' +
    '<a class="my-account" href="#profile/you">' + avatar(visitor, 'avatar-small') + '<span class="my-account-label"><strong>You</strong>' +
    '<small>@you</small></span>' + icon('more', 17) + '</a></div>';
  mobileNav.innerHTML = nav.filter(([path]) => !['settings', 'news'].includes(path)).map(item => navLink(item, true)).join('');
}

function followButton(account) {
  const following = hasAction(state, 'follow', visitor.id, account.id);
  return '<button type="button" class="follow-button ' + (following ? 'following' : '') + '" data-action="follow" data-id="' + account.id +
    '" aria-label="' + (following ? 'Unfollow ' : 'Follow ') + esc(account.name) + '" aria-pressed="' + following + '">' +
    (following ? 'Following' : 'Follow') + '</button>';
}

function personRow(account, withBio = false) {
  return '<div class="person-row">' + avatar(account, 'avatar-small', true) + '<a class="person-name" href="' + href('profile', account.id) +
    '"><strong>' + esc(account.name) + '</strong>' + (withBio ? botLabel(account) : '') + '<small>@' + esc(account.handle) +
    '</small>' + (withBio ? '<p>' + esc(account.bio) + '</p>' : '') + '</a>' + (account.bot ? followButton(account) : '') + '</div>';
}

function trendRow(topic, index) {
  return '<a class="trend-row" href="' + href('topic', topic.id) + '"><span class="trend-index">' +
    String(index + 1).padStart(2, '0') + '</span><span class="trend-info"><small>' + esc(topic.category) + '</small>' +
    '<strong>#' + esc(topic.tag) + '</strong><span>' + numberOf(topic.count, 'post') + ' today</span></span>' + icon('diagonal', 15) + '</a>';
}

function railContents() {
  const stats = trending(state, Date.now(), activity);
  const recommended = ['kai', 'rue', 'milo', 'ika', 'jules', 'io'].map(getAccount)
    .filter(account => !hasAction(state, 'follow', visitor.id, account.id)).slice(0, 3);
  return (route[0] === 'explore' ? '' : searchForm('rail-search')) +
    '<section class="live-card"><div class="live-title"><span>' + icon('pulse', 15) + ' THE SIMULATION</span><span class="live-status ' +
    (!state.running ? 'paused' : '') + '"><i></i>' + (state.running ? 'LIVE' : 'PAUSED') +
    '</span></div><h2>Life on the timeline<span>.</span></h2><p>' + new Intl.NumberFormat().format(bots.length) +
    ' bot profiles · ' + (state.running ? 'Browsing and engaging now.' : 'Community activity paused.') +
    '</p><a href="#settings">Simulation controls ' + icon('arrow', 15) + '</a></section>' +
    '<section class="panel"><div class="panel-head"><h2>Trending on Z</h2><span>' + icon('trend', 18) + '</span></div>' +
    '<div class="rail-trends">' + railTrends(stats) + '</div>' +
    '<a class="panel-link" href="#explore">Explore what’s trending ' + icon('arrow', 15) + '</a></section>' +
    '<div class="rail-news">' + railNews() + '</div>' +
    (recommended.length ? '<section class="panel suggestions"><div class="panel-head"><h2>People to follow</h2></div>' +
      recommended.map(account => personRow(account)).join('') + '<a class="panel-link" href="#people">Find more people ' + icon('arrow', 15) + '</a></section>' : '') +
    '<footer class="rail-footer"><a href="#settings">About the simulation</a><span>Z SOCIAL</span></footer>';
}

function railNews() {
  const stories = rankedNews(snapshot.stories, state, activity).slice(0, 3);
  if (!stories.length) return '';
  return '<section class="panel news-rail-panel"><div class="panel-head"><h2>In the news</h2><span>' + icon('news', 17) + '</span></div>' +
    stories.map(story => headlineCard(story, true)).join('') +
    '<a class="panel-link" href="#news">More headlines ' + icon('arrow', 15) + '</a></section>';
}

function railTrends(stats) {
  return stats.topics.length ? stats.topics.slice(0, 4).map(trendRow).join('') : '<p class="panel-empty">It’s quiet on Z right now.</p>';
}

function action(kind, glyph, label, post, stats) {
  const tally = stats[kind]?.length ?? 0;
  const isToggle = ['like', 'repost', 'bookmark'].includes(kind);
  const active = isToggle && stats[kind].some(entry => entry.actor === visitor.id);
  const title = kind === 'view' ? 'View accounts that saw this post' : (active ? 'Undo ' + label.toLowerCase() : label);
  return '<button type="button" class="post-action ' + kind + (active ? ' pressed' : '') +
    '" data-action="' + kind + '" data-id="' + post.id + '" data-count="' + tally + '" title="' + title +
    '" aria-label="' + title + (['reply', 'repost', 'view', 'like'].includes(kind) ? ', ' + tally : '') + '"' +
    (isToggle ? ' aria-pressed="' + active + '"' : '') + '>' + icon(glyph, 18) +
    (kind === 'view' || (tally && kind !== 'bookmark') ? '<span>' + tally + '</span>' : '') + '</button>';
}

function postCard(post, { reposter, detail = false } = {}) {
  const account = getAccount(post.author);
  const stats = activity.get(post.id);
  const topic = getTopic(post.topic);
  const media = mediaSrc(post.media);
  const replyTo = post.parent && getPost(state, post.parent);
  const alt = post.media === 'after-hours' ? 'Rain reflecting violet and pink lights on a downtown street after dark' : 'Image attached to the post';
  return '<article class="post' + (detail ? ' post-detail' : '') + '" data-post-id="' + post.id + '">' +
    (reposter ? '<div class="reposted-by">' + icon('repost', 15) + esc(getAccount(reposter).name) + ' reposted</div>' : '') +
    '<div class="post-grid">' + avatar(account, '', true) + '<div class="post-content"><div class="post-head"><a class="display-name" href="' +
    href('profile', account.id) + '">' + esc(account.name) + '</a>' + botLabel(account) + '<span class="handle">@' + esc(account.handle) +
    '</span><span class="post-dot">·</span><a class="post-time" href="' + href('post', post.id) + '" aria-label="Open post from ' +
    esc(account.name) + '" title="' + esc(new Date(post.time).toLocaleString()) + '">' + relative(post.time) + '</a>' +
    '<div class="post-options">' + button('more', 'Post options', 'menu', post.id) + (postMenu === post.id ?
      '<div class="post-menu"><a href="' + href('post', post.id) + '">Open thread</a><button type="button" data-action="share" data-id="' +
        post.id + '">Copy post link</button><button type="button" data-action="engagement" data-id="' + post.id + '">Post activity</button></div>' : '') + '</div></div>' +
    (replyTo && !detail ? '<div class="replying">Replying to <a href="' + href('post', replyTo.id) + '">@' + esc(getAccount(replyTo.author).handle) + '</a></div>' : '') +
    (post.text ? '<div class="post-copy">' + rawText(post.text) + '</div>' : '') +
    (topic && !post.parent && !post.text.toLowerCase().includes('#' + topic.tag.toLowerCase()) ?
      '<a class="hashtag post-topic" href="' + href('topic', topic.id) + '">#' + esc(topic.tag) + '</a>' : '') +
    (post.source ? sourceCard(post.source) : '') +
    (media ? '<button type="button" class="post-media ' + (post.media === 'after-hours' ? 'wide' : '') + '" data-action="media" data-id="' +
      post.id + '" aria-label="Open image"><img src="' + esc(media) + '" alt="' + alt + '"' +
      (post.media === 'after-hours' ? ' width="1320" height="550"' : '') + '></button>' : '') +
    '<div class="post-actions">' + action('reply', 'reply', 'Reply', post, stats) + action('repost', 'repost', 'Repost', post, stats) +
    action('like', 'like', 'Like', post, stats) + action('view', 'view', 'Views', post, stats) + '<div class="post-actions-end">' +
    action('bookmark', 'bookmark', 'Bookmark', post, stats) + action('share', 'share', 'Share', post, stats) + '</div></div></div></div></article>';
}

function sourceCard(story) {
  return '<a class="post-source" href="' + href('news', story.id) + '">' + icon('news', 17) + '<span><small>' +
    esc(story.publisher) + '</small><strong>' + esc(story.title) + '</strong></span>' + icon('diagonal', 14) + '</a>';
}

function composer({ modal = false, parent = '' } = {}) {
  const text = !modal && !parent ? composeDraft : '';
  const media = !modal && !parent ? composeMedia : null;
  const label = parent ? 'Reply' : 'Post';
  return '<form class="composer" data-composer data-parent="' + parent + '">' + avatar(visitor, '', true) +
    '<div class="composer-content"><textarea name="text" rows="2" maxlength="' + limit +
    '" aria-label="' + (parent ? 'Write a reply' : 'Write a post') + '" placeholder="' + (parent ? 'Write a reply…' : 'What’s on your timeline?') +
    '">' + esc(text) + '</textarea><div class="attachment" ' + (media ? '' : 'hidden') + '>' +
    (media ? attachmentHtml(media) : '') + '</div><div class="composer-toolbar"><div class="composer-tools">' +
    button('image', 'Add image', 'attach') + button('smile', 'Add emoji', 'emoji') + button('hash', 'Add topic', 'tags') +
    '<input type="file" name="image" accept="image/png,image/jpeg,image/webp,image/gif" hidden></div><span class="character-count">' +
    text.length + '/' + limit + '</span><button type="submit" class="primary submit-post" ' + (!text.trim() && !media ? 'disabled' : '') +
    '>' + label + '</button></div><div class="composer-picker" hidden></div></div></form>';
}

function attachmentHtml(media) {
  return '<img src="' + esc(media) + '" alt="Image attachment preview">' + button('close', 'Remove image', 'remove-image');
}

function homePosts() {
  const following = route[1] === 'following';
  const items = feed(state, following).filter(({ post }) => !pending.has(post.id));
  if (!following && items.length > 3) {
    const firstNews = items.findIndex(({ post }) => post.source && Date.now() - post.time < 48 * 3600000);
    if (firstNews > 2) items.splice(2, 0, ...items.splice(firstNews, 1));
  }
  return items.length ? items.map(({ post, reposter }) => postCard(post, { reposter })).join('') :
    empty('user', 'Find your people', 'Follow a few accounts to see their posts here.', '<a class="secondary" href="#people">Browse profiles</a>');
}

function renderHome() {
  const tab = route[1] === 'following' ? 'following' : 'for-you';
  const controls = '<div class="feed-controls"><button type="button" class="pending-button" data-action="feed-refresh"' +
    (pending.size ? '' : ' hidden') + '>' + numberOf(pending.size, 'new post') + '</button>' + liveBadge() +
    '</div><div id="feed-refresh-status" class="feed-refresh-status" role="status" aria-live="polite" hidden>' +
    icon('refresh', 16) + '<span></span></div>';
  return header('Home', { aside: controls }) + links([
    ['For you', '#home', 'for-you'], ['Following', '#home/following', 'following'],
  ], tab) + composer() + '<div id="home-posts">' + homePosts() + '</div>';
}

function updatePending() {
  const button = main.querySelector('.pending-button');
  if (!button) return;
  button.hidden = !pending.size;
  button.textContent = numberOf(pending.size, 'new post');
  button.setAttribute('aria-label', 'Refresh feed, ' + button.textContent);
}

function paintRefresh(message, loading = false) {
  const status = main.querySelector('#feed-refresh-status');
  if (!status) return;
  status.hidden = !message;
  status.classList.toggle('refreshing', loading);
  status.querySelector('span').textContent = message;
}

function repaintHomeFeed() {
  const container = main.querySelector('#home-posts');
  if (!container) return;
  pending.clear();
  updatePending();
  activity = indexActivity(state);
  container.innerHTML = homePosts();
  observePosts();
}

async function refreshFeed({ scroll = false } = {}) {
  const now = Date.now();
  if (route[0] !== 'home' || dialog.open || refreshInFlight || now - lastRefresh < 1400) return;
  if (scroll) window.scrollTo(0, 0);
  const currentRoute = route;
  lastRefresh = now;
  refreshInFlight = true;
  wasDownFeed = false;
  pullStart = null;
  const focusedButton = document.activeElement.matches('.pending-button');
  repaintHomeFeed();
  if (focusedButton) main.focus({ preventScroll: true });
  paintRefresh('Refreshing feed…', true);
  await loadNews();
  refreshInFlight = false;
  if (route !== currentRoute) return;
  if (pending.size && window.scrollY <= 3 && !dialog.open) repaintHomeFeed();
  paintRefresh('Feed updated');
  setTimeout(() => {
    if (!refreshInFlight && route === currentRoute && pullStart === null) paintRefresh('');
  }, 950);
}

function headlineCard(story, compact = false) {
  const topic = getTopic(story.topic);
  return '<a href="' + href('news', story.id) + '" class="headline-card' + (compact ? ' compact' : '') + '">' +
    '<span class="headline-icon">' + icon(story.topic === 'science' ? 'spark' : 'news', 18) + '</span><span><small>' +
    esc(story.publisher) + ' · ' + esc(relative(story.publishedAt)) + (compact ? '' : ' · ' + esc(topic.category)) +
    '</small><strong>' + esc(story.title) + '</strong></span>' + icon('diagonal', 15) + '</a>';
}

function renderExplore() {
  const stats = trending(state, Date.now(), activity);
  const section = route[2] || 'all';
  const query = search.trim().toLowerCase().replace(/^[@#]/, '');
  let content;
  if (query) {
    const matchingPeople = bots.filter(account => [account.name, account.handle, account.bio].join(' ').toLowerCase().includes(query));
    const matchingNews = snapshot.stories.filter(story => [story.title, story.publisher, getTopic(story.topic).category].join(' ').toLowerCase().includes(query));
    const matchingPosts = [...state.posts].reverse().filter(post => !post.parent &&
      [post.text, getTopic(post.topic)?.tag, getAccount(post.author).handle].join(' ').toLowerCase().includes(query));
    const matchingTopics = topics.filter(topic => [topic.category, topic.tag, topic.headline].join(' ').toLowerCase().includes(query));
    const resultSections = [
      (section === 'all' || section === 'people') && matchingPeople.length ?
        '<section class="results-group"><h2>People</h2>' + matchingPeople.slice(0, 30).map(account => personRow(account, true)).join('') + '</section>' : '',
      (section === 'all' || section === 'topics') && matchingTopics.length ?
        '<section class="results-group"><h2>Topics</h2>' + matchingTopics.map(topic => '<a class="topic-result" href="' +
          href('topic', topic.id) + '">#' + esc(topic.tag) + icon('arrow', 16) + '</a>').join('') + '</section>' : '',
      (section === 'all' || section === 'news') && matchingNews.length ?
        '<section class="results-group"><h2>News</h2>' + matchingNews.slice(0, 24).map(story => headlineCard(story)).join('') + '</section>' : '',
      (section === 'all' || section === 'posts') && matchingPosts.length ?
        '<section class="results-posts"><h2>Posts</h2>' + matchingPosts.map(post => postCard(post)).join('') + '</section>' : '',
    ].join('');
    content = links([['All', href('explore', search), 'all'], ['Posts', href('explore', search, 'posts'), 'posts'],
      ['People', href('explore', search, 'people'), 'people'], ['Topics', href('explore', search, 'topics'), 'topics'],
      ['News', href('explore', search, 'news'), 'news']], section) +
      (resultSections || empty('search', 'Nothing found', 'Try a different name, topic or word.'));
  } else {
    const stories = rankedNews(snapshot.stories, state, activity).slice(0, 5);
    content = '<section class="explore-section"><div class="section-head"><h2>Trending news</h2><a class="inline-link news-more" href="#news">All news ' +
      icon('arrow', 15) + '</a></div>' + (stories.length ? stories.map(story => headlineCard(story)).join('') :
        '<p class="muted">Live headlines are unavailable right now.</p>') + '</section>' +
      '<section class="explore-section"><div class="section-head"><h2>Trending topics</h2></div><div class="topic-grid">' +
      stats.topics.map(trendRow).join('') + '</div></section><div class="section-head section-pad"><h2>Trending posts</h2></div>' +
      stats.posts.slice(0, 15).map(post => postCard(post)).join('');
  }
  return header('Explore', { aside: '<a class="mobile-settings" href="#settings" aria-label="Settings">' + icon('gear') + '</a>' }) +
    '<div class="explore-search-wrap">' + searchForm('explore-search') + '</div>' + content;
}

function renderTopic() {
  const topic = getTopic(route[1]);
  if (!topic) return missing();
  const posts = state.posts.filter(post => !post.parent && post.topic === topic.id).sort((a, b) => b.time - a.time);
  const headlines = rankedNews(snapshot.stories.filter(story => story.topic === topic.id), state, activity).slice(0, 3);
  return header('#' + topic.tag, { back: true }) + '<div class="topic-feature"><span class="eyebrow">' + esc(topic.category) +
    '</span>' + (topic.headline ? '<h2>' + esc(topic.headline) + '</h2>' : '') +
    (headlines.length ? headlines.map(story => headlineCard(story)).join('') : '') + '</div>' +
    posts.map(post => postCard(post)).join('');
}

function renderNews() {
  if (!route[1]) {
    const stories = rankedNews(snapshot.stories, state, activity);
    return header('News', { aside: '<span class="news-live">' + icon('news', 15) + ' REAL-WORLD</span>' }) +
      '<section class="explore-section"><div class="section-head"><h2>Top headlines</h2>' +
      (snapshot.updated ? '<span>Updated ' + relative(snapshot.updated) + '</span>' : '') + '</div>' +
      (stories.length ? stories.map(story => headlineCard(story)).join('') :
        '<p class="muted">Live headlines are unavailable right now.</p>') + '</section>';
  }
  const current = snapshot.stories.find(story => story.id === route[1]) ??
    state.posts.find(post => post.source?.id === route[1])?.source;
  if (current) {
    const reactions = state.posts.filter(post => !post.parent && post.source?.id === current.id)
      .sort((a, b) => b.time - a.time);
    return header('News', { back: true }) + '<article class="news-detail"><span class="eyebrow">' +
      esc(current.publisher) + ' · ' + esc(getTopic(current.topic).category) + '</span><h2>' + esc(current.title) +
      '</h2><p class="muted">' + esc(new Date(current.publishedAt).toLocaleString()) + '</p>' +
      '<a class="secondary" href="' + esc(current.url) + '" target="_blank" rel="noopener noreferrer">Read at ' +
      esc(current.publisher) + icon('diagonal', 15) + '</a></article>' +
      '<div class="section-head section-pad"><h2>Conversation on Z</h2></div>' +
      (reactions.length ? reactions.map(post => postCard(post)).join('') :
        '<p class="muted section-pad">There are no posts about this story yet.</p>');
  }
  const topic = getTopic(route[1]);
  if (!topic?.headline) return missing();
  return header('In-world news', { back: true }) + '<article class="story"><div class="story-art" style="' + atlas(topic.art) +
    '"></div><div class="story-content"><span class="eyebrow">FICTIONAL · ' + esc(topic.category) + '</span><h2>' + esc(topic.headline) +
    '</h2><p>' + esc(topic.brief) + '</p><a class="inline-link" href="' + href('topic', topic.id) + '">Read the conversation ' +
    icon('arrow', 16) + '</a></div></article>';
}

function renderProfile() {
  const account = getAccount(route[1]);
  if (!account) return missing();
  const section = route[2] || 'posts';
  const following = state.actions.filter(event => event.kind === 'follow' && event.actor === account.id);
  const followers = state.actions.filter(event => event.kind === 'follow' && event.target === account.id);
  const ownPosts = state.posts.filter(post => post.author === account.id);
  const list = section === 'likes' ? state.actions.filter(event => event.kind === 'like' && event.actor === account.id)
    .sort((a, b) => b.time - a.time).map(event => getPost(state, event.target)) :
    ownPosts.filter(post => section === 'replies' ? post.parent : !post.parent).sort((a, b) => b.time - a.time);
  return header(account.name, { back: true, aside: account.id === visitor.id ?
    '<a class="icon-button" href="#settings" aria-label="Settings" title="Settings">' + icon('gear') + '</a>' : '' }) +
    '<section class="profile"><div class="profile-banner ' + (account.art === 'illustrated' ? 'profile-banner-illustrated' : '') +
    '" style="' + (account.art === 'illustrated' ? bannerStyle(account.avatar) : atlas(account.avatar)) +
    '"></div><div class="profile-body">' +
    '<div class="profile-top">' + avatar(account, 'avatar-profile') + (account.bot ? followButton(account) : '') +
    '</div><h2>' + esc(account.name) + botLabel(account) + '</h2><span class="handle">@' + esc(account.handle) + '</span><p>' +
    esc(account.bio) + '</p><div class="network"><button type="button" data-action="following-list" data-id="' + account.id +
    '"><strong>' + following.length + '</strong> Following</button><button type="button" data-action="follower-list" data-id="' +
    account.id + '"><strong>' + followers.length + '</strong> ' + (followers.length === 1 ? 'Follower' : 'Followers') +
    '</button></div></div></section>' + links([
      ['Posts', href('profile', account.id), 'posts'],
      ['Replies', href('profile', account.id, 'replies'), 'replies'],
      ['Likes', href('profile', account.id, 'likes'), 'likes'],
    ], section) + (list.length ? list.map(post => postCard(post)).join('') :
      empty('spark', 'Quiet here for now', 'New activity will show up here.'));
}

function renderNotifications() {
  const entries = alerts(state);
  const verbs = { like: 'liked your post', repost: 'reposted your post', reply: 'replied to your post', follow: 'followed you' };
  return header('Notifications') + (entries.length ? entries.map(entry => {
    const account = getAccount(entry.actor);
    return '<a class="notification" href="' + (entry.kind === 'follow' ? href('profile', entry.actor) : href('post', entry.target)) +
      '"><span class="notification-icon ' + entry.kind + '">' + icon(entry.kind === 'follow' ? 'user' : entry.kind) + '</span>' +
      avatar(account, 'avatar-small') + '<div><strong>' + esc(account.name) + '</strong> ' + verbs[entry.kind] +
      '<small>' + relative(entry.time) + '</small>' + (entry.text ? '<p>' + esc(entry.text) + '</p>' : '') + '</div></a>';
  }).join('') : empty('bell', 'All caught up', 'When someone follows you or engages with your posts, you’ll see it here.'));
}

function renderBookmarks() {
  const saved = state.actions.filter(action => action.kind === 'bookmark' && action.actor === visitor.id).sort((a, b) => b.time - a.time);
  return header('Bookmarks') + (saved.length ? saved.map(entry => postCard(getPost(state, entry.target))).join('') :
    empty('bookmark', 'Save something for later', 'Bookmark a post to keep it here.', '<a class="secondary" href="#home">Go to Home</a>'));
}

function renderPeople() {
  const page = Math.max(1, Math.min(Math.ceil(bots.length / pageSize), Number.parseInt(route[1], 10) || 1));
  const first = (page - 1) * pageSize;
  const people = bots.slice(first, first + pageSize);
  return header('People', { back: true }) + '<div class="people-directory"><p class="muted">' + new Intl.NumberFormat().format(bots.length) +
    ' bot profiles</p><a class="inline-link" href="#explore">Search profiles ' + icon('arrow', 15) + '</a></div>' +
    '<div class="people-list">' + people.map(account => personRow(account, true)).join('') + '</div><nav class="people-pagination" aria-label="People pages">' +
    (page > 1 ? '<a class="secondary" href="' + href('people', page - 1) + '">Previous</a>' : '<span></span>') +
    '<span>Page ' + page + ' of ' + Math.ceil(bots.length / pageSize) + '</span>' +
    (first + pageSize < bots.length ? '<a class="secondary" href="' + href('people', page + 1) + '">Next</a>' : '<span></span>') + '</nav>';
}

function renderPost() {
  const post = getPost(state, route[1]);
  if (!post) return missing();
  const parent = getPost(state, post.parent);
  const replies = activity.get(post.id).reply.slice().sort((a, b) => a.time - b.time);
  return header('Post', { back: true }) + (parent ? '<div class="thread-parent">' + postCard(parent) + '</div>' : '') +
    postCard(post, { detail: true }) + (post.author === visitor.id ?
      '<div class="reply-tools"><button type="button" class="secondary" data-action="request-reply" data-id="' + post.id + '">' +
      icon('spark', 15) + ' Invite an AI reply</button><span id="reply-status" class="muted" role="status">' + replyStatus(post.id) + '</span></div>' : '') +
    composer({ parent: post.id }) +
    '<div class="section-head section-pad"><h2>Replies</h2></div><div id="thread-replies" data-count="' + threadSize(replies) + '">' +
    renderReplies(replies) + '</div>';
}

function threadSize(replies) {
  return replies.length + replies.reduce((total, reply) => total + activity.get(reply.id).reply.length, 0);
}

function renderReplies(replies) {
  if (!replies.length) return '<p class="muted section-pad">No replies yet.</p>';
  return replies.map(reply => {
    const branch = activity.get(reply.id).reply;
    return postCard(reply) + (branch.length ? '<div class="thread-branch">' + branch.map(post => postCard(post)).join('') + '</div>' : '');
  }).join('');
}

function modelControls() {
  const controls = '<button type="button" class="secondary" data-action="model-enable">' + icon('spark', 15) +
    (modelState.status === 'failed' ? ' Retry' : ' Enable AI replies') + '</button>';
  const descriptions = {
    idle: 'Download a local language model to enable conversations in this browser. Requires WebGPU and a first-time download of about 2 GB.',
    loading: 'Downloading and starting the model. ' + modelState.progress + '%',
    failed: modelState.error,
    ready: 'The on-device model can now read threads and respond in character. Your conversations stay in this browser.',
  };
  return '<div class="setting-row ai-settings"><div><strong>Contextual AI replies</strong><p>' +
    esc(descriptions[modelState.status]) + '</p></div>' +
    (modelState.status === 'ready' ? '<span class="live-badge"><i></i> READY</span>' :
      (modelState.status === 'loading' ? '<progress max="100" value="' + modelState.progress + '" aria-label="AI model loading"></progress>' : controls)) +
    '</div>';
}

function renderSettings() {
  return header('Settings', { back: true }) + '<div class="settings-content"><section><div class="section-head"><h2>Appearance</h2></div>' +
    '<div class="themes">' + [['dark', 'Dark', 'moon'], ['light', 'Light', 'sun']].map(([value, label, glyph]) =>
      '<button type="button" class="theme-option ' + value + ' ' + (state.theme === value ? 'current' : '') + '" data-action="theme" data-id="' + value +
      '" aria-pressed="' + (state.theme === value) + '"><span class="theme-sample"><i></i><i></i><i></i></span><span class="theme-title">' +
      icon(glyph, 18) + label + (state.theme === value ? icon('check', 17) : '') + '</span></button>').join('') + '</div></section>' +
    '<section><div class="section-head"><h2>Simulation</h2></div><div class="setting-row"><div><strong>Automatic bot activity</strong>' +
    '<p>Community members browse and react while this tab is active.</p></div><button type="button" role="switch" aria-label="Automatic bot activity" aria-checked="' +
    state.running + '" class="switch" data-action="running"><span></span></button></div><div id="model-controls">' + modelControls() +
    '</div></section><section><div class="section-head"><h2>About Z</h2></div><p class="muted">' +
    'Public headlines and AI-written news reactions are refreshed by GitHub Actions. Your posts, preferences and community activity are stored in this browser.' +
    '</p></section></div>';
}

function missing() {
  return header('Page unavailable', { back: true }) + empty('compass', 'Nothing to see here', 'This page or post may belong to another browser’s simulation.',
    '<a class="secondary" href="#home">Go to Home</a>');
}

const pages = {
  home: renderHome, explore: renderExplore, notifications: renderNotifications, bookmarks: renderBookmarks,
  profile: renderProfile, settings: renderSettings, people: renderPeople, topic: renderTopic, news: renderNews, post: renderPost,
};

function render({ restoreFocus = false } = {}) {
  const focused = document.activeElement;
  const control = restoreFocus && focused?.dataset.action;
  const controlId = focused?.dataset.id;
  const root = rail.contains(focused) ? rail : main.contains(focused) ? main : null;
  activity = indexActivity(state);
  document.documentElement.dataset.theme = state.theme;
  document.documentElement.classList.toggle('home-feed', route[0] === 'home');
  document.querySelector('meta[name="theme-color"]').content = state.theme === 'light' ? '#f7f7f0' : '#101110';
  renderNavigation();
  main.innerHTML = (pages[route[0]] ?? missing)();
  rail.innerHTML = railContents();
  observePosts();
  if (control && root) {
    const match = [...root.querySelectorAll('[data-action]')].find(item => item.dataset.action === control && item.dataset.id === controlId);
    match?.focus({ preventScroll: true });
  }
}

const visiblePosts = new Set();
let focusedPost = null;
let dwellTimer;
let attentionFrame;
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting && entry.target.isConnected) visiblePosts.add(entry.target);
    else visiblePosts.delete(entry.target);
  }
  queueAttention();
});

function tabActive() {
  return !document.hidden && document.hasFocus();
}

function visiblePostId() {
  return dialog.open ? dialog.dataset.viewsPost ?? null : focusedPost?.dataset.postId;
}

function primaryPost() {
  if (!tabActive() || dialog.open) return null;
  const top = main.querySelector('.page-head')?.getBoundingClientRect().bottom ?? 0;
  const navTop = mobileNav.offsetHeight ? mobileNav.getBoundingClientRect().top : window.innerHeight;
  const center = top + (navTop - top) * 0.43;
  let best = null;
  let bestDistance = Infinity;
  for (const element of visiblePosts) {
    if (!element.isConnected) continue;
    const bounds = element.getBoundingClientRect();
    const low = Math.max(bounds.top, top);
    const high = Math.min(bounds.bottom, navTop);
    if (high - low < Math.min(bounds.height * 0.4, (navTop - top) * 0.33)) continue;
    const distance = Math.abs(center - (low + high) / 2);
    if (distance < bestDistance) {
      best = element;
      bestDistance = distance;
    }
  }
  return best;
}

function focusPost(element) {
  if (element === focusedPost) return;
  clearTimeout(dwellTimer);
  focusedPost = element;
  if (!element) return;
  const id = element.dataset.postId;
  if (getPost(state, id)?.author === visitor.id || hasAction(state, 'view', visitor.id, id)) return;
  dwellTimer = setTimeout(() => {
    if (focusedPost !== element || primaryPost() !== element) return;
    if (recordAction(state, 'view', visitor.id, id, Date.now())) {
      scheduleSave();
      syncBadges();
    }
  }, 700);
}

function queueAttention() {
  if (attentionFrame !== undefined) return;
  attentionFrame = requestAnimationFrame(() => {
    attentionFrame = undefined;
    focusPost(primaryPost());
  });
}

function observePosts() {
  observer.disconnect();
  visiblePosts.clear();
  focusPost(null);
  main.querySelectorAll('[data-post-id]').forEach(element => observer.observe(element));
}

function syncBadges() {
  activity = indexActivity(state);
  main.querySelectorAll('.post-action[data-count]').forEach(control => {
    const kind = control.dataset.action;
    if (!['view', 'repost', 'reply', 'like', 'bookmark'].includes(kind)) return;
    const records = activity.get(control.dataset.id)?.[kind];
    if (!records) return;
    const count = records.length;
    const oldCount = Number(control.dataset.count);
    if (control.hasAttribute('aria-pressed')) {
      const pressed = records.some(entry => entry.actor === visitor.id);
      control.classList.toggle('pressed', pressed);
      control.setAttribute('aria-pressed', String(pressed));
      const label = kind === 'like' ? 'Like' : kind === 'repost' ? 'Repost' : 'Bookmark';
      control.title = pressed ? 'Undo ' + label.toLowerCase() : label;
    }
    control.dataset.count = count;
    const label = control.title + (kind !== 'bookmark' ? ', ' + count : '');
    if (control.getAttribute('aria-label') !== label) control.setAttribute('aria-label', label);
    if (count === oldCount || kind === 'bookmark') return;
    let number = control.querySelector('span');
    if (!count && kind !== 'view') {
      number?.remove();
      return;
    }
    if (!number) {
      number = document.createElement('span');
      control.append(number);
    }
    number.textContent = count;
    if (count > oldCount && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      number.getAnimations().forEach(animation => animation.cancel());
      number.animate([{ transform: 'translateY(3px)', opacity: 0.55 }, { transform: 'translateY(0)', opacity: 1 }],
        { duration: 200, easing: 'ease-out' });
    }
  });
  const trends = rail.querySelector('.rail-trends');
  if (Date.now() - lastTrendSync >= 1800 && trends && !trends.contains(document.activeElement)) {
    const updated = railTrends(trending(state, Date.now(), activity));
    if (trends.innerHTML !== updated) trends.innerHTML = updated;
    lastTrendSync = Date.now();
  }
  const unread = alerts(state).some(alert => alert.time > (state.alertsSeen ?? 0));
  for (const item of document.querySelectorAll('.nav-item[href="#notifications"] .nav-icon')) {
    if (unread && !item.querySelector('.unread')) item.insertAdjacentHTML('beforeend', '<i class="unread"></i>');
    else if (!unread) item.querySelector('.unread')?.remove();
  }
  if (dialog.open && dialog.dataset.viewsPost) syncViewers(dialog.dataset.viewsPost);
}

function toast(text) {
  clearTimeout(toastTimer);
  toastElement.textContent = text;
  toastElement.classList.add('visible');
  toastTimer = setTimeout(() => toastElement.classList.remove('visible'), 3000);
}

function openDialog(title, content, className = '') {
  delete dialog.dataset.viewsPost;
  focusPost(null);
  dialog.className = className;
  dialog.innerHTML = '<div class="dialog-head"><h2 id="dialog-title">' + title + '</h2>' + button('close', 'Close dialog', 'close') +
    '</div>' + content;
  if (!dialog.open) dialog.showModal();
}

function openViews(post) {
  openDialog('Post views', '<p class="dialog-intro">Each account counts once. <span class="view-tally"></span></p>' +
    '<p class="dialog-intro views-empty">No views yet.</p><div class="dialog-people view-accounts"></div>');
  dialog.dataset.viewsPost = post.id;
  syncViewers(post.id);
}

function syncViewers(id) {
  const views = activity.get(id)?.view;
  if (!views) return;
  const counts = dialog.querySelector('.view-tally');
  if (counts.dataset.count === String(views.length)) return;
  counts.dataset.count = views.length;
  counts.textContent = numberOf(views.length, 'account');
  dialog.querySelector('.views-empty').hidden = views.length > 0;
  const list = dialog.querySelector('.view-accounts');
  const known = new Set([...list.children].map(row => row.dataset.actor));
  for (const view of views) {
    if (known.has(view.actor)) continue;
    const row = document.createElement('div');
    row.dataset.actor = view.actor;
    row.innerHTML = personRow(getAccount(view.actor));
    // Keep existing rows in place while someone is scrolling through the list.
    list.append(row);
  }
}

function openEngagement(post) {
  const stats = activity.get(post.id);
  const rows = [['like', 'Likes'], ['repost', 'Reposts'], ['reply', 'Replies']];
  openDialog('Post activity', '<div class="dialog-people">' + rows.map(([kind, name]) =>
    '<section class="activity-section"><h3>' + name + ' <span>' + stats[kind].length + '</span></h3>' +
    stats[kind].map(event => personRow(getAccount(event.actor ?? event.author))).join('') + '</section>').join('') + '</div>');
}

function openNetwork(kind, id) {
  const following = kind === 'following-list';
  const people = state.actions.filter(event => event.kind === 'follow' && (following ? event.actor === id : event.target === id))
    .map(event => getAccount(following ? event.target : event.actor));
  openDialog(following ? 'Following' : 'Followers', people.length ?
    '<div class="dialog-people">' + people.map(account => personRow(account)).join('') + '</div>' :
    '<p class="dialog-intro">No accounts here yet.</p>');
}

function updateComposer(form) {
  const field = form.elements.text;
  const media = form.querySelector('.attachment img')?.getAttribute('src');
  form.querySelector('.character-count').textContent = field.value.length + '/' + limit;
  form.querySelector('[type=submit]').disabled = !field.value.trim() && !media;
  field.style.height = '';
  if (field.scrollHeight > field.clientHeight) field.style.height = Math.min(field.scrollHeight, 180) + 'px';
  if (!dialog.contains(form) && !form.dataset.parent) {
    composeDraft = field.value;
    composeMedia = media ?? null;
  }
}

function showPicker(form, type) {
  const panel = form.querySelector('.composer-picker');
  if (!panel.hidden && panel.dataset.picker === type) {
    panel.hidden = true;
    return;
  }
  panel.hidden = false;
  panel.dataset.picker = type;
  panel.innerHTML = type === 'emoji' ?
    emoji.map(piece => '<button type="button" data-action="insert" data-id="' + piece + '">' + piece + '</button>').join('') :
    topics.map(topic => '<button type="button" data-action="insert" data-id="#' + topic.tag + '">#' + topic.tag + '</button>').join('');
  panel.querySelector('button')?.focus();
}

async function attach(file, form) {
  if (!file) return;
  if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) || file.size > 8 * 1024 * 1024) {
    toast('Choose a PNG, JPEG, WebP or GIF under 8 MB.');
    return;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    if (!form.isConnected) return;
    const holder = form.querySelector('.attachment');
    holder.innerHTML = attachmentHtml(canvas.toDataURL('image/webp', 0.83));
    holder.hidden = false;
    updateComposer(form);
  } catch {
    toast('That image could not be opened.');
  }
}

async function share(post) {
  const url = new URL(href('post', post.id), location.href).href;
  try {
    await navigator.clipboard.writeText(url);
    toast('Post link copied');
  } catch {
    openDialog('Copy post link', '<p class="dialog-intro">Select the link to copy it.</p><input class="share-url" aria-label="Post link" value="' + esc(url) + '" readonly>');
    dialog.querySelector('input').select();
  }
}

function refreshActivity(newPosts = []) {
  const now = Date.now();
  const ids = new Set(newPosts.filter(post => !post.parent).map(post => post.id));
  if (route[0] === 'home') {
    const latest = feed(state, route[1] === 'following').filter(({ post }) => ids.has(post.id)).map(({ post }) => post.id);
    for (const id of latest) pending.add(id);
    if (latest.length) updatePending();
  } else if (route[0] === 'notifications' && !dialog.open && !main.contains(document.activeElement.closest('a'))) {
    state.alertsSeen = now;
    main.innerHTML = renderNotifications();
  }
  scheduleSave();
  syncBadges();
  const thread = document.querySelector('#thread-replies');
  const replies = route[0] === 'post' && activity.get(route[1])?.reply;
  if (thread && replies && thread.dataset.count !== String(threadSize(replies)) && !dialog.open && !thread.contains(document.activeElement)) {
    thread.dataset.count = threadSize(replies);
    thread.innerHTML = renderReplies(replies.slice().sort((a, b) => a.time - b.time));
    observePosts();
  }
}

function replyStatus(id) {
  const request = requestedReplies.find(item => item.id === id);
  return request && modelState.status === 'ready' ? 'A bot is reading the conversation…' : '';
}

function updateModelControls() {
  const settings = document.querySelector('#model-controls');
  if (settings) settings.innerHTML = modelControls();
}

function requestReply(post) {
  if (!post || post.author !== visitor.id) return;
  if (!requestedReplies.some(item => item.id === post.id)) requestedReplies.push({ id: post.id, attempts: 0 });
  requestedReplies = requestedReplies.slice(-5);
  if (modelState.status !== 'ready') return;
  const status = document.querySelector('#reply-status');
  if (status) status.textContent = replyStatus(post.id);
  void generateTurn(true);
}

async function enableModel() {
  if (modelState.status === 'loading' || modelState.status === 'ready') return;
  modelState = { status: 'loading', progress: 0, error: '' };
  updateModelControls();
  try {
    await loadDeviceModel(progress => {
      if (modelState.progress === progress) return;
      modelState.progress = progress;
      updateModelControls();
    });
    modelState.status = 'ready';
    toast('Contextual AI replies are ready');
    if (requestedReplies.length) void generateTurn(true);
  } catch (error) {
    modelState.status = 'failed';
    modelState.error = !navigator.gpu ? 'This browser or device does not support WebGPU. Try a WebGPU-enabled desktop browser.' :
      'The model could not start. Check your connection and available GPU memory, then retry.';
    console.warn('Z model startup:', error instanceof Error ? error.message : 'Unknown error');
  }
  updateModelControls();
}

async function generateTurn(requestOnly = false) {
  if (modelBusy || modelState.status !== 'ready' || !tabActive() || (requestOnly && !requestedReplies.length)) return;
  const request = requestedReplies[0];
  const target = request ? getPost(state, request.id) : null;
  if (target && sessions.has(getPost(state, target.parent)?.author)) return;
  const plan = planTurn(state, snapshot.stories, {
    target, preferThreadPeer: !request?.attempts, busy: new Set(sessions.keys()), featured: visiblePostId(),
  });
  if (!plan) {
    if (request) requestedReplies.shift();
    return;
  }
  const session = reservePost(sessions, plan.bot.id, plan.focus?.id ?? null);
  if (!session) return;
  modelBusy = true;
  let result;
  let retry = false;
  try {
    const output = await runDeviceModel(plan.prompt);
    if (sessions.get(session.actor) !== session) {
      retry = true;
      return;
    }
    result = applyTurn(state, plan, output);
    retry = request && !result && request.attempts < 1;
    if (retry) request.attempts++;
    refreshActivity(result?.post ? [result.post] : []);
  } catch {
    if (request) toast('The model could not finish this reply.');
  } finally {
    modelBusy = false;
    releasePost(sessions, session);
    if (request && !retry) requestedReplies = requestedReplies.filter(item => item !== request);
    const status = document.querySelector('#reply-status');
    if (status && route[1] === target?.id) status.textContent = replyStatus(target.id);
    if (!retry && requestedReplies.length) void generateTurn(true);
  }
}

async function loadNews({ initial = false } = {}) {
  if (location.protocol === 'file:') return;
  try {
    const response = await fetch(new URL('./world.json', location.href), { cache: 'no-cache', signal: AbortSignal.timeout(12000) });
    if (!response.ok) return;
    const payload = await response.json();
    if (Number.isFinite(snapshot.updated) && (!Number.isFinite(payload?.updated) || payload.updated < snapshot.updated)) return;
    snapshot = ingestWorld(state, payload);
    try { localStorage.setItem(worldKey, JSON.stringify(payload)); } catch { /* Current news still renders. */ }
    if (!dialog.open && !['TEXTAREA', 'INPUT'].includes(document.activeElement.tagName) &&
        ((initial && route[0] === 'home' && window.scrollY <= 3) || ['news', 'explore'].includes(route[0]))) {
      save();
      render({ restoreFocus: true });
    } else {
      const section = rail.querySelector('.rail-news');
      if (section) section.innerHTML = railNews();
      refreshActivity(snapshot.newPosts);
    }
  } catch {
    // Existing headlines retain their original timestamp.
  }
}

const handlers = {
  back: () => { if (previousRoute !== location.hash) location.hash = previousRoute; else visit('home'); },
  compose: () => {
    openDialog('New post', composer({ modal: true }), 'compose-dialog');
    dialog.querySelector('textarea').focus();
  },
  close: () => dialog.close(),
  menu: id => {
    postMenu = postMenu === id ? null : id;
    render({ restoreFocus: true });
    if (postMenu) main.querySelector('.post-menu a')?.focus();
  },
  reply: id => {
    const post = getPost(state, id);
    openDialog('Reply to ' + esc(getAccount(post.author).name), composer({ modal: true, parent: id }), 'compose-dialog');
    dialog.querySelector('textarea').focus();
  },
  like: id => togglePost('like', id),
  repost: id => togglePost('repost', id),
  bookmark: id => togglePost('bookmark', id),
  view: id => openViews(getPost(state, id)),
  share: id => share(getPost(state, id)),
  engagement: id => openEngagement(getPost(state, id)),
  media: id => {
    const post = getPost(state, id);
    openDialog('Post image', '<img class="enlarged-media" src="' + esc(mediaSrc(post.media)) + '" alt="Image attached to the post">', 'image-dialog');
  },
  'following-list': id => openNetwork('following-list', id),
  'follower-list': id => openNetwork('follower-list', id),
  follow: (id, control) => {
    const active = toggleAction(state, 'follow', visitor.id, id, Date.now());
    save();
    if (dialog.contains(control)) {
      control.outerHTML = followButton(getAccount(id));
      [...dialog.querySelectorAll('[data-action="follow"]')].find(item => item.dataset.id === id)?.focus();
    }
    render({ restoreFocus: true });
    toast(active ? 'Following ' + getAccount(id).name : 'Unfollowed ' + getAccount(id).name);
  },
  theme: id => {
    state.theme = id;
    save();
    render({ restoreFocus: true });
  },
  running: () => {
    state.running = !state.running;
    if (!state.running) {
      for (const session of sessions.values()) {
        if (session.seenAt !== undefined) releasePost(sessions, session);
      }
    }
    save();
    render({ restoreFocus: true });
  },
  'model-enable': () => { void enableModel(); },
  'request-reply': id => {
    const post = getPost(state, id);
    requestReply(post);
    if (modelState.status !== 'ready') {
      visit('settings');
      toast('Enable AI replies to join conversations.');
    }
  },
  'feed-refresh': () => { void refreshFeed({ scroll: true }); },
  attach: (_, control) => control.form.elements.image.click(),
  emoji: (_, control) => showPicker(control.form, 'emoji'),
  tags: (_, control) => showPicker(control.form, 'tags'),
  insert: (value, control) => {
    const form = control.form;
    const field = form.elements.text;
    const token = value.startsWith('#') ? ' ' + value + ' ' : value;
    if (field.value.length - (field.selectionEnd - field.selectionStart) + token.length <= limit) {
      field.setRangeText(token, field.selectionStart, field.selectionEnd, 'end');
    }
    form.querySelector('.composer-picker').hidden = true;
    updateComposer(form);
    field.focus();
  },
  'remove-image': (_, control) => {
    const form = control.form;
    control.parentElement.hidden = true;
    control.parentElement.replaceChildren();
    updateComposer(form);
    form.elements.text.focus();
  },
};

function togglePost(kind, id) {
  const active = toggleAction(state, kind, visitor.id, id, Date.now());
  save();
  if (kind === 'bookmark' && route[0] === 'bookmarks' && !active) render({ restoreFocus: true });
  else syncBadges();
  if (kind === 'bookmark') toast(active ? 'Added to Bookmarks' : 'Removed from Bookmarks');
  if (kind === 'repost') toast(active ? 'Reposted' : 'Repost removed');
}

function readClickedPost(element) {
  const post = element.closest('[data-post-id]');
  if (!post) return;
  markMovement();
  focusPost(null);
  if (recordAction(state, 'view', visitor.id, post.dataset.postId, Date.now())) {
    save();
    syncBadges();
  }
}

document.addEventListener('click', event => {
  const home = event.target.closest('.nav-item[href="#home"], .brand[href="#home"], .mobile-brand[href="#home"]');
  if (home && route[0] === 'home') {
    event.preventDefault();
    void refreshFeed({ scroll: true });
    return;
  }
  if (event.target.closest('button, a')) readClickedPost(event.target);
  const control = event.target.closest('[data-action]');
  if (control) {
    event.preventDefault();
    handlers[control.dataset.action]?.(control.dataset.id, control);
    queueAttention();
    return;
  }
  if (event.target.closest('.skip-link')) {
    event.preventDefault();
    main.focus();
    main.scrollIntoView({ block: 'start' });
    return;
  }
  if (dialog.open && (event.target === dialog || event.target.closest('a[href^="#"]'))) dialog.close();
  queueAttention();
  if (postMenu && !event.target.closest('.post-options')) {
    postMenu = null;
    main.querySelector('.post-menu')?.remove();
  }
});

document.addEventListener('keydown', event => {
  if (event.key === 'Home' && window.scrollY <= 3 && !event.target.closest?.('input, textarea, [contenteditable]')) {
    void refreshFeed();
  }
  if (event.key === 'Escape' && postMenu) {
    postMenu = null;
    render({ restoreFocus: true });
  }
});

document.addEventListener('input', event => {
  const form = event.target.closest('[data-composer]');
  if (form && event.target.name === 'text') updateComposer(form);
});

document.addEventListener('change', event => {
  const form = event.target.closest('[data-composer]');
  if (form && event.target.name === 'image') {
    attach(event.target.files[0], form);
    event.target.value = '';
  }
});

document.addEventListener('submit', event => {
  const form = event.target;
  event.preventDefault();
  if (form.matches('.search-form')) {
    search = form.elements.query.value.trim();
    if (search) visit('explore', search);
    else visit('explore');
    return;
  }
  if (!form.matches('[data-composer]')) return;
  const parent = form.dataset.parent || null;
  const media = form.querySelector('.attachment img')?.getAttribute('src') ?? null;
  const post = publish(state, visitor.id, { text: form.elements.text.value, parent, media }, Date.now());
  if (!post) return;
  save();
  if (dialog.open) dialog.close();
  if (!parent) {
    if (main.contains(form)) {
      composeDraft = '';
      composeMedia = null;
    }
    pending.clear();
    visit('home');
    window.scrollTo(0, 0);
  } else {
    visit('post', parent);
  }
  if (modelState.status === 'ready' && state.running) requestReply(post);
  toast(parent ? 'Reply posted' : 'Posted to Z');
});

dialog.addEventListener('close', () => observePosts());
window.addEventListener('hashchange', event => {
  previousRoute = new URL(event.oldURL).hash || '#home';
  route = readRoute();
  wasDownFeed = false;
  pullStart = null;
  pullDistance = 0;
  search = route[0] === 'explore' ? route[1] ?? '' : '';
  if (route[0] === 'notifications') {
    state.alertsSeen = Date.now();
    save();
  }
  pending.clear();
  postMenu = null;
  if (dialog.open) dialog.close();
  render();
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
});
function markMovement() {
  lastMovement = Date.now();
  nextVisit = Math.min(nextVisit, lastMovement + 450);
}

window.addEventListener('scroll', () => {
  markMovement();
  queueAttention();
  if (route[0] !== 'home') return;
  if (window.scrollY > 80) wasDownFeed = true;
  else if (window.scrollY <= 3 && wasDownFeed) {
    wasDownFeed = false;
    void refreshFeed();
  }
}, { passive: true });
window.addEventListener('resize', queueAttention);
main.addEventListener('wheel', event => {
  if (route[0] !== 'home' || event.deltaY >= 0 || window.scrollY > 3) return;
  const now = Date.now();
  if (now - topWheelAt > 250) void refreshFeed();
  topWheelAt = now;
}, { passive: true });

main.addEventListener('touchstart', event => {
  pullStart = route[0] === 'home' && !dialog.open && window.scrollY <= 3 && event.touches.length === 1 &&
    !event.target.closest('input, textarea, [contenteditable]') ? event.touches[0].clientY : null;
  pullDistance = 0;
}, { passive: true });
main.addEventListener('touchmove', event => {
  if (pullStart === null || refreshInFlight || event.touches.length !== 1) return;
  pullDistance = event.touches[0].clientY - pullStart;
  if (pullDistance < -10 || window.scrollY > 3) {
    pullStart = null;
    return;
  }
  if (pullDistance > 16) paintRefresh(pullDistance >= 72 ? 'Release to refresh' : 'Pull down to refresh');
}, { passive: true });
function finishPull(cancelled = false) {
  if (pullStart === null) return;
  pullStart = null;
  if (refreshInFlight) return;
  paintRefresh('');
  if (!cancelled && pullDistance >= 72) void refreshFeed();
}
main.addEventListener('touchend', () => finishPull(), { passive: true });
main.addEventListener('touchcancel', () => finishPull(true), { passive: true });

function pauseAttention() {
  if (saveTimer !== undefined) save({ flush: true });
  sessions.clear();
  focusPost(null);
}

window.addEventListener('blur', pauseAttention);
window.addEventListener('focus', queueAttention);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseAttention();
  else queueAttention();
});
window.addEventListener('storage', event => {
  if (event.key !== storageKey || !event.newValue) return;
  let incoming;
  try {
    if (localStorage.getItem(storageKey) !== event.newValue) return;
    incoming = JSON.parse(event.newValue);
  } catch {
    return;
  }
  if (incoming?.version !== 1 || !Array.isArray(incoming.posts) || !Array.isArray(incoming.actions)) return;
  const newTimeline = incoming.namespace !== state.namespace;
  state = incoming;
  if (newTimeline && !dialog.open && !document.activeElement.matches('input, textarea, [contenteditable]')) render();
  else syncBadges();
  if (route[0] === 'home') {
    const shown = new Set([...main.querySelectorAll('#home-posts [data-post-id]')].map(item => item.dataset.postId));
    for (const { post } of feed(state, route[1] === 'following')) {
      if (!shown.has(post.id)) pending.add(post.id);
    }
    updatePending();
  }
});

if (route[0] === 'notifications') state.alertsSeen = Date.now();
render();
save();
void loadNews({ initial: true });
setInterval(() => { if (tabActive()) void loadNews(); }, 10 * 60 * 1000);
setInterval(() => {
  if (!tabActive()) return;
  const now = Date.now();
  if (state.running) {
    if (advanceCommunity(state, sessions, { time: now })) refreshActivity();
    if (now >= nextVisit) {
      openCommunityVisit(state, sessions, { time: now, featured: visiblePostId() });
      nextVisit = now + (now - lastMovement < 2100 ? 500 : 1150) + Math.random() * 700;
    }
    if (now >= nextModelTurn) {
      nextModelTurn = now + 32000;
      void generateTurn();
    }
  }
  if (requestedReplies.length) void generateTurn(true);
}, 220);
