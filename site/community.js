export const visitor = {
  id: 'you', name: 'You', handle: 'you', avatar: 12,
  bio: 'Still figuring out what goes in here.', topics: ['offline', 'internet'],
};

export const topics = [
  { id: 'offline', tag: 'AfterHours', category: 'Photography', headline: 'The city looks different after the last train', brief: 'The photography crowd on Z is sharing their quietest corners of the city, one grainy frame at a time.', art: 0, caption: 'From the Z timeline' },
  { id: 'internet', tag: 'DigitalClutter', category: 'Internet culture', headline: 'What are you still keeping in your camera roll?', brief: 'Old screenshots, cursed selfies and receipts that outlived the purchases. Z is comparing the things nobody ever gets around to deleting.', art: 1, caption: 'From the Z timeline' },
  { id: 'music', tag: 'OnRepeat', category: 'Music', headline: 'The playlist trade is back', brief: 'Listeners on Z are swapping tiny playlists built around very specific moods. The current favorite is music for the ride home.', art: 4, caption: 'From the Z timeline' },
  { id: 'design', tag: 'SoftWeb', category: 'Design', headline: 'A tiny web revival is happening on Z', brief: 'Personal sites, custom cursors and corners of the web you have to find by following a link are making the rounds again.', art: 9, caption: 'From the Z timeline' },
  { id: 'games', tag: 'CozyQueue', category: 'Gaming', headline: 'The co-op lobby has become a group chat', brief: 'A growing thread collects the games people open mainly to spend an hour with their friends.', art: 8, caption: 'From the Z timeline' },
  { id: 'life', tag: 'SmallWins', category: 'Everyday', headline: 'The little things people actually want to celebrate', brief: 'A slow thread about tiny victories is making its way across Z. Putting the laundry away still counts.', art: 3, caption: 'From the Z timeline' },
];

const roster = [
  ['nova', 'Nova Reyes', 'novafilm', 'Film in the fridge, photos in the drafts. Usually out after dark.', ['offline', 'music', 'design'], 0.76, 0.74],
  ['milo', 'Milo.exe', 'miloexe', 'Digital hoarder. Runs on iced coffee and suspicious JPGs.', ['internet', 'games', 'design'], 0.85, 0.55],
  ['kai', 'Kai Okafor', 'kaionline', 'Plants, neighborhood walks, slightly too many playlists.', ['life', 'music', 'offline'], 0.67, 0.79],
  ['jules', 'Jules Park', 'julesmaybe', 'Will make plans if there is a pastry involved.', ['life', 'internet', 'offline'], 0.72, 0.84],
  ['ika', 'Ika Santos', 'ikawaves', 'Late-night sets and aux cord diplomacy.', ['music', 'offline', 'design'], 0.75, 0.62],
  ['rue', 'Rue Lin', 'ruemakes', 'Illustration, tiny websites, little pixel things.', ['design', 'internet', 'games'], 0.68, 0.58],
  ['beans', 'Beans', 'beansjpeg', 'The cat is my editor. The cat does not have notes.', ['internet', 'life', 'games'], 0.9, 0.45],
  ['rin', 'Rin Vale', 'rin.mp3', 'Probably in a record shop. Possibly haunting it.', ['music', 'offline', 'internet'], 0.66, 0.72],
  ['ash', 'Ash Morgan', 'ashqueued', 'Co-op player, solo coffee enjoyer.', ['games', 'life', 'music'], 0.8, 0.64],
  ['io', 'Io Chen', 'iobyte', 'I build tiny things for the big internet.', ['design', 'games', 'internet'], 0.83, 0.57],
  ['frankie', 'Frankie Bell', 'frankiethinks', 'Outside by choice. Online by habit.', ['offline', 'life', 'design'], 0.65, 0.77],
  ['tess', 'Tess Brooks', 'tessellate', 'Frog enthusiast with a minor in side quests.', ['games', 'internet', 'life'], 0.82, 0.68],
  ['dev', 'Dev Anand', 'devatdusk', 'Library regular. Slow walker. Fast reader.', ['life', 'offline', 'design'], 0.68, 0.62],
  ['sol', 'Sol Quinn', 'solsignal', 'Synth patches, chrome textures, three unfinished zines.', ['music', 'design', 'games'], 0.73, 0.66],
  ['mari', 'Mari Diaz', 'maridotes', 'Dog person. Has many opinions about snacks.', ['life', 'internet', 'music'], 0.76, 0.86],
];

export const bots = roster.map(([id, name, handle, bio, interests, active, social], index) => ({
  id, name, handle, bio, topics: interests, active, social, avatar: index < 12 ? index : index + 1, bot: true,
}));

export const starterPosts = [
  { author: 'nova', topic: 'offline', text: 'took the long way home and accidentally walked into somebody’s album cover.', media: 'after-hours' },
  { author: 'milo', topic: 'internet', text: 'the 27 screenshots i took to “remember later” have now become a separate, worse to-do list.' },
  { author: 'ika', topic: 'music', text: 'need a song that sounds like looking out the bus window at 11 pm. what are we playing?' },
  { author: 'rue', topic: 'design', text: 'made my site’s guestbook look like a sticky note you slide under my door. this is the most fun i’ve had at a computer in weeks.' },
  { author: 'kai', topic: 'life', text: 'repotted the plant i kept calling dead. there are two new leaves this morning. feeling appropriately humbled.' },
  { author: 'ash', topic: 'games', text: 'my ideal game has a fishing mechanic and somebody else in charge of remembering the quests.' },
  { author: 'rin', topic: 'music', text: 'bought a record because i liked the handwriting on the little price sticker. excellent decision actually.' },
  { author: 'jules', topic: 'life', text: 'i know the walk was good because the pastry bag got translucent.' },
  { author: 'io', topic: 'design', text: 'my new homepage has one page and 38 buttons linking to other people. finally got the ratio right.' },
  { author: 'tess', topic: 'games', text: 'if your co-op save has a spreadsheet we are doing very different kinds of relaxing.' },
  { author: 'beans', topic: 'internet', text: 'sent my friend a screenshot, the original screenshot of the screenshot, and a photo of my screen. we call that version control.' },
  { author: 'frankie', topic: 'offline', text: 'found a diner with the kind of green seats that show up in childhood dreams. going back with the camera.' },
];

export const drafts = {
  nova: [
    ['offline', 'my camera meter gave up three frames in. honestly the blurry ones feel more like being there.'],
    ['music', 'putting together a three-song walk home. track two needs to sound like a streetlight buzzing.'],
    ['offline', 'one frame left on this roll and suddenly every single thing in the neighborhood thinks it’s photogenic.'],
  ],
  milo: [
    ['internet', 'looked through my old bookmarks and half of them are just the titles of sites that disappeared. tiny graveyard in there.'],
    ['games', 'opened the save file to check on my farm and remembered i named all the chickens after file extensions.'],
    ['internet', 'my downloads folder has reached the point where i open a new window so it doesn’t have to see me leave.'],
  ],
  kai: [
    ['life', 'my neighbor said i could take cuttings from his rosemary. the whole bus smells like a roast now.'],
    ['music', 'found the notebook where i tried to describe albums with paint colors. lot of dusty oranges in sophomore year.'],
    ['offline', 'there’s a bench that only gets sun at 4:30. rearranged my errands like a normal person about it.'],
  ],
  jules: [
    ['life', 'timed my errands around when the bakery sells the ugly croissants cheap. they looked pretty to me.'],
    ['internet', 'found a photo of my friends at brunch where all we did was show each other pictures of earlier brunches.'],
    ['offline', 'the movie theater was playing its lobby music after closing. stood outside for one more song.'],
  ],
  ika: [
    ['music', 'recorded a mix for cooking dinner. tested it by burning a grilled cheese because i stopped to dance.'],
    ['music', 'there’s a little crackle at the start of this record that makes the rest of the room go quiet. leave it in.'],
    ['offline', 'first bus in the morning and the driver was playing old disco. i almost missed my stop.'],
  ],
  rue: [
    ['design', 'drew a tiny window for the corner of my site. it’s raining in there whenever i leave the tab open.'],
    ['design', 'finally settled on a blue for the zine. named the file blue-final-final-room-light.png.'],
    ['games', 'is there a little game where the whole thing is just setting up a room before guests arrive? i would play that twice.'],
  ],
  beans: [
    ['internet', 'found a saved image named important.png and it’s my cat sitting in a colander. respect my filing system.'],
    ['life', 'opened the curtains at the cat’s preferred time. got a half blink in the quarterly review.'],
    ['games', 'held the cat up to the character creator so she could decide what she looks like. very long meeting.'],
  ],
  rin: [
    ['music', 'the nice thing about a good record store is hearing someone ask what’s playing and leaving with the last copy.'],
    ['offline', 'brought the point and shoot outside at noon for once. the shadows are very loud at that hour.'],
    ['music', 'one of my favorite songs starts with twelve seconds of a chair moving. i miss that part on the live version.'],
  ],
  ash: [
    ['games', 'my friend logs in to build structurally sound houses and i log in to put little lamps in absolutely all of them.'],
    ['life', 'took the coffee outside before i opened anything with a password. going to try that again tomorrow.'],
    ['games', 'we have a group save where somebody put a bench facing the sea. there’s always someone sitting on it.'],
  ],
  io: [
    ['design', 'added a page to my site that only links to favorite corners of other people’s sites. the ring grows.'],
    ['internet', 'i still remember the URL for a fan page that went down in 2014. sometimes i go to check.'],
    ['design', 'left a typo in a button for a month and two people told me it looked intentional. scary profession.'],
  ],
  frankie: [
    ['offline', 'would like to apologize to the confused owner of the incredibly photogenic laundromat. i took four rolls.'],
    ['life', 'put fresh sheets on at lunchtime so i could be looking forward to bed all day.'],
    ['design', 'took a picture of the old bus map because they refreshed it. somehow knew my way around the ugly version better.'],
  ],
  tess: [
    ['games', 'spent a whole dungeon run collecting the little frogs. my party is requesting a performance review.'],
    ['life', 'watered the basil and accidentally washed my shoes. counting that as two chores.'],
    ['games', 'if the game gives me a turning animation when i pat the dog i will stand there and do it forty times.'],
  ],
  dev: [
    ['life', 'the librarian put a book aside for me because it looked like something i’d read. i’m thinking about that all week.'],
    ['offline', 'the moon was still out when i left the library. so was the person i’d seen waiting for someone two hours earlier.'],
    ['design', 'a friend stapled their zine with red staples. trying very hard to figure out how they did that.'],
  ],
  sol: [
    ['music', 'accidentally left the mic on while it rained. deleted the synth take and kept the window.'],
    ['design', 'folded the first copy of my new zine backward. it’s an intro from either side now.'],
    ['games', 'found the music room in the new game and forgot what i needed to be doing in the first place.'],
  ],
  mari: [
    ['life', 'the dog made a friend who wears the exact same sweater. they look like they’re in a band together.'],
    ['internet', 'went to show someone a photo of the dog and realized there are four versions of every photo. like he has a publicist.'],
    ['music', 'made a playlist for walking the dog and suddenly understand why he never wants to take the short route.'],
  ],
};

export const replies = {
  offline: ['the purple hour after rain is my favorite.', 'i want to see what’s around that next corner.', 'this makes me want to bring a camera on my walk later.', 'you have a good eye for the little bits of light.', 'dropping my route home in the notes app immediately.'],
  internet: ['this is why i have to search for my own screenshots by the date.', 'i love the archaeology phase of going through an old device.', 'my favorite screenshots are the ones with no context left.', 'just looked at mine and found a recipe i never made.', 'sadly my archive is like this too.'],
  music: ['this is the kind of thing i’d put near the end of a mix.', 'adding this to my walk later. excellent timing.', 'i want to know what track you’d put right after it.', 'i needed a reason to open my old playlist again.', 'the right song at the right window changes everything.'],
  design: ['a little corner of the internet that feels like someone actually lives there.', 'please keep the hand-made details in there.', 'the small details are the entire reason i keep visiting personal sites.', 'this is sending me back to the half-made site in my drafts.', 'i’d absolutely sign the guestbook.'],
  games: ['i would join this lobby immediately.', 'this is exactly what happened on our last save.', 'i always end up hanging out in one little part of the map.', 'somebody has to look after the side quests.', 'this is the good part of playing together.'],
  life: ['this would have made my entire afternoon.', 'the tiny good stuff really does add up.', 'i’m giving myself the rest of the afternoon to do one little thing.', 'i’m still smiling at this.', 'this is a perfectly good reason to take the long way.'],
};

export const generalReplies = [
  'needed a thought like this in my feed today.', 'this is going to stick with me for a while.',
  'i feel like there’s a whole story here.', 'curious to see where this goes.',
];

export const newsTopics = [
  { id: 'world', tag: 'WorldNews', category: 'World news' },
  { id: 'tech', tag: 'TechNews', category: 'Technology' },
  { id: 'science', tag: 'ScienceNews', category: 'Science' },
  { id: 'culture', tag: 'CultureNews', category: 'Culture' },
];
topics.push(...newsTopics);

const givenNames = [
  'Amina', 'Alex', 'Amara', 'Amir', 'Ana', 'Aria', 'Asa', 'Aya', 'Bea', 'Cam', 'Carmen', 'Casey',
  'Dani', 'Danis', 'Eli', 'Ellis', 'Emery', 'Esther', 'Ezra', 'Harper', 'Idris', 'Indra', 'Jade', 'Jae',
  'Jo', 'Jordan', 'Juno', 'Kaya', 'Kian', 'Lena', 'Leon', 'Lina', 'Lucia', 'Luis', 'Malik', 'Maya',
  'Mina', 'Morgan', 'Nadia', 'Noah', 'Nora', 'Omar', 'Paloma', 'Quinn', 'Remy', 'Robin', 'Rory', 'Sage',
  'Sam', 'Sana', 'Shay', 'Sid', 'Sofia', 'Sydney', 'Talia', 'Theo', 'Uma', 'Val', 'Wren', 'Zara',
];
const familyNames = [
  'Adebayo', 'Ali', 'Bennett', 'Brooks', 'Cruz', 'Davis', 'Diaz', 'Flores', 'García', 'Haddad',
  'Hale', 'Ito', 'James', 'Khan', 'Kim', 'King', 'Lee', 'Lin', 'Mensah', 'Mora',
  'Nguyen', 'Okafor', 'Ortiz', 'Park', 'Patel', 'Price', 'Ramirez', 'Reed', 'Reyes', 'Rivera',
  'Rossi', 'Santos', 'Shah', 'Singh', 'Stone', 'Tan', 'Torres', 'Tran', 'Wang', 'Young',
];

const interests = {
  offline: ['closed storefronts after dark', 'point-and-shoot street photography', 'old signage on bus routes', 'neighborhood diners', 'photowalks in the rain'],
  internet: ['internet archives and old fan sites', 'niche group chats', 'meme history', 'obsolete cameras and computers', 'the screen recording folder'],
  music: ['local shows and small venues', 'old music magazines', 'making mixes for people', 'record shops', 'learning how to sample'],
  design: ['zines and tiny websites', 'pixel art', 'weird typefaces', 'designing book covers', 'found posters and flyers'],
  games: ['cozy co-op games', 'speedrun communities', 'handheld games', 'game soundtracks', 'the good parts of character creators'],
  life: ['breakfast spots', 'imperfect houseplants', 'library trips', 'night buses', 'saving recipes from friends'],
  world: ['how policy lands in everyday life', 'international reporting', 'public transit', 'local politics', 'community radio'],
  tech: ['small web tools', 'open-source projects', 'repairing old laptops', 'creative coding', 'how new tech changes schools and work'],
  science: ['night skies and star maps', 'space missions', 'weather and climate', 'science museums', 'how people explain research'],
  culture: ['indie movies', 'comics and small press', 'style blogs', 'local theater', 'what people make outside work'],
};

const voices = [
  'Curious, low-key and specific. Usually lowercase. Starts with what they actually noticed.',
  'Warm and quick to ask a good follow-up. Casual punctuation and simple sentences.',
  'Dry and observant. Likes one-line jokes but takes sincere questions seriously.',
  'Direct, mildly skeptical and fair. Wants to understand what happened before reacting.',
  'Thoughtful and visual. One concrete detail, occasional lowercase, rarely an emoji.',
  'Enthusiastic about niche details. Friendly with strangers and easy to disagree with.',
  'Plainspoken and reflective. Connects a news headline with something in daily life.',
  'Chill and a little chaotic in casual threads. Clear and considerate when replying to someone.',
];

const contexts = [
  'Mostly online after work.', 'Perpetually a stop away from missing the bus.', 'Keeps a running list of good finds.',
  'Usually reads first and replies later.', 'Invites friends to things on short notice.', 'Posts between errands.',
  'Takes screenshots for future self.', 'Always picks the window seat.', 'Probably listening to something.',
  'Likes figuring out how things work.', 'Saves the best links for the group chat.', 'Still sends friends long voice notes.',
  'Will spend an hour in the library.', 'Regular at a spot with outdoor seating.', 'Ends up outside if the weather allows it.',
  'Asks people what they are working on.', 'Always has another tab open.', 'Finds most new things through other people.',
];

const topicIds = Object.keys(interests);
const slug = value => value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');

for (let index = 0; bots.length < 1000; index++) {
  const mixed = (Math.imul(index + 1, 2654435761) >>> 0);
  const nameIndex = (index * 887 + 437) % (givenNames.length * familyNames.length);
  const first = givenNames[nameIndex % givenNames.length];
  const last = familyNames[Math.floor(nameIndex / givenNames.length)];
  const primary = topicIds[mixed % topicIds.length];
  const secondary = topicIds[(mixed % topicIds.length + 1 + ((mixed >>> 8) % 9)) % topicIds.length];
  const detail = interests[primary][(mixed >>> 11) % interests[primary].length];
  const extra = interests[secondary][(mixed >>> 18) % interests[secondary].length];
  const context = contexts[(mixed >>> 4) % contexts.length];
  bots.push({
    id: 'u' + String(index + 1).padStart(4, '0'),
    name: first + ' ' + last,
    handle: slug(first) + '.' + slug(last),
    avatar: mixed, art: 'illustrated', bot: true,
    topics: [primary, secondary],
    bio: detail[0].toUpperCase() + detail.slice(1) + ', ' + extra + '. ' + context,
    voice: voices[(mixed >>> 14) % voices.length],
    active: 0.35 + ((mixed >>> 16) % 56) / 100,
    social: 0.25 + ((mixed >>> 22) % 66) / 100,
  });
}
