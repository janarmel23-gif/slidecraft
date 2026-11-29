import type { Blueprint, SlideSpec } from './blueprints';
import type { LevelId } from './levels';

/**
 * Subject templates: Preschool, English, Science and Math (plus classroom life).
 * Content is real, age-appropriate starter material teachers can use as-is or edit.
 */

// ---------------------------------------------------------------- Spec helpers
const cover = (kicker: string, subtitle: string, footer = '{level}'): SlideSpec => ({ kind: 'cover', kicker, title: '{topic}', subtitle, footer });
const close = (title: string, subtitle: string): SlideSpec => ({ kind: 'closing', title, subtitle });
const quiz = (title: string, question: string, options: string[], answer: number, explanation?: string): SlideSpec => ({ kind: 'quiz', title, question, options, answer, ...(explanation ? { explanation } : {}) });
const vocab = (title: string, words: [string, string][]): SlideSpec => ({ kind: 'vocab', title, words: words.map(([term, meaning]) => ({ term, meaning })) });
const steps = (title: string, s: [string, string][]): SlideSpec => ({ kind: 'steps', title, steps: s.map(([label, text]) => ({ label, text })) });
const cards = (title: string, c: [string, string][], reveal = true): SlideSpec => ({ kind: 'cards', title, cards: c.map(([emoji, label]) => ({ emoji, label })), reveal });
const count = (title: string, emoji: string, n: number): SlideSpec => ({ kind: 'countIt', title, emoji, count: n });
const bullets = (title: string, items: string[], highlight?: string): SlideSpec => ({ kind: 'bullets', title, items, ...(highlight ? { highlight } : {}) });
const two = (title: string, lh: string, li: string[], rh: string, ri: string[]): SlideSpec => ({ kind: 'twoColumn', title, left: { heading: lh, items: li }, right: { heading: rh, items: ri } });
const discuss = (title: string, question: string, minutes = 3): SlideSpec => ({ kind: 'discussion', title, question, minutes });
const stats = (title: string, s: [string, string][]): SlideSpec => ({ kind: 'stats', title, stats: s.map(([value, label]) => ({ value, label })) });
const bars = (title: string, b: [string, number][], caption?: string): SlideSpec => ({ kind: 'bars', title, bars: b.map(([label, value]) => ({ label, value })), ...(caption ? { caption } : {}) });
const timeline = (title: string, s: [string, string][]): SlideSpec => ({ kind: 'timeline', title, steps: s.map(([label, text]) => ({ label, text })) });
const agenda = (title: string, items: string[]): SlideSpec => ({ kind: 'agenda', title, items });
const picture = (title: string, text: string): SlideSpec => ({ kind: 'imageText', title, text });
const quote = (q: string, author: string): SlideSpec => ({ kind: 'quote', quote: q, author });

const OPTS = ['Option A: edit me', 'Option B: edit me', 'Option C: edit me', 'Option D: edit me'];

const PRE: LevelId[] = ['preschool', 'early'];
const PRE3: LevelId[] = ['preschool', 'early', 'primary'];
const K2: LevelId[] = ['early', 'primary'];
const K4: LevelId[] = ['early', 'primary', 'upperPrimary'];
const P: LevelId[] = ['primary', 'upperPrimary'];
const P7: LevelId[] = ['primary', 'upperPrimary', 'lowerSecondary'];
const P12: LevelId[] = ['primary', 'upperPrimary', 'lowerSecondary', 'upperSecondary'];
const UP: LevelId[] = ['upperPrimary', 'lowerSecondary'];
const UP12: LevelId[] = ['upperPrimary', 'lowerSecondary', 'upperSecondary'];
const SEC: LevelId[] = ['lowerSecondary', 'upperSecondary'];
const K12: LevelId[] = ['early', 'primary', 'upperPrimary', 'lowerSecondary', 'upperSecondary'];

const bp = (b: Omit<Blueprint, 'category'>): Blueprint => ({ category: 'Teaching', ...b });

// ================================================================ PRESCHOOL
const preschool: Blueprint[] = [
  bp({
    id: 'circle-time', name: 'Circle Time', subject: 'Classroom', levels: PRE, styles: ['pastel', 'rainbow'], defaultTopic: 'Circle Time',
    description: 'Morning greeting, feelings check-in, weather and our day.',
    slides: [
      cover('GOOD MORNING!', 'Let’s say hello!'),
      cards('How do you feel today?', [['😀', 'Happy'], ['😢', 'Sad'], ['😠', 'Angry'], ['😴', 'Sleepy']]),
      cards('What is the weather?', [['☀️', 'Sunny'], ['🌧️', 'Rainy'], ['☁️', 'Cloudy'], ['❄️', 'Snowy']]),
      steps('Our day', [['Play', 'Toys and blocks 🧸'], ['Snack', 'Yummy time 🍎'], ['Story', 'Listen and look 📖'], ['Home', 'See you tomorrow 🏠']]),
      discuss('Share time', 'What did you do yesterday?', 2),
      close('Let’s have a great day!', 'Clap, clap, hooray! 👏'),
    ],
  }),
  bp({
    id: 'colors-shapes', name: 'Colours & Shapes', subject: 'Math', levels: PRE, styles: ['pastel', 'crayon'], defaultTopic: 'Colours & Shapes',
    description: 'Big colour and shape cards with tap-to-answer questions.',
    slides: [
      cover('LET’S LEARN', 'Look, point and say!'),
      cards('Colours', [['🔴', 'Red'], ['🔵', 'Blue'], ['🟡', 'Yellow'], ['🟢', 'Green'], ['🟠', 'Orange'], ['🟣', 'Purple']]),
      cards('Shapes', [['⚪', 'Circle'], ['🟥', 'Square'], ['🔺', 'Triangle'], ['⭐', 'Star']]),
      quiz('Find the shape', 'Which one is a circle?', ['⚪ Circle', '🔺 Triangle'], 0),
      quiz('Find the colour', 'Which one is red?', ['🔵 Blue', '🔴 Red'], 1),
      discuss('Shape hunt', 'Can you find something round in our room?', 2),
      close('Great looking!', 'You know your colours and shapes! ⭐'),
    ],
  }),
  bp({
    id: 'numbers-1-5', name: 'Numbers 1 to 5', subject: 'Math', levels: PRE, styles: ['rainbow', 'pastel'], defaultTopic: 'Numbers 1 to 5',
    description: 'Count fun objects together; the number pops up on click.',
    slides: [
      cover('COUNT WITH ME', 'One, two, three, four, five!'),
      count('How many apples?', '🍎', 3),
      count('How many stars?', '⭐', 5),
      count('How many ducks?', '🦆', 2),
      quiz('Which has more?', 'Which group has more fish?', ['🐟🐟🐟', '🐟'], 0),
      close('Super counting!', 'Count your fingers: 1, 2, 3, 4, 5! 🖐️'),
    ],
  }),
  bp({
    id: 'animals-sounds', name: 'Animals & Their Sounds', subject: 'Science', levels: PRE, styles: ['pastel', 'crayon'], defaultTopic: 'Animal Friends',
    description: 'Farm and wild animals; guess the sound before it’s revealed.',
    slides: [
      cover('ANIMAL FRIENDS', 'Who says what?'),
      vocab('Who says…?', [['🐶 Dog', 'Woof woof!'], ['🐱 Cat', 'Meow!'], ['🐮 Cow', 'Moo!'], ['🦆 Duck', 'Quack quack!']]),
      cards('Farm animals', [['🐷', 'Pig'], ['🐴', 'Horse'], ['🐑', 'Sheep'], ['🐔', 'Hen']]),
      cards('Wild animals', [['🦁', 'Lion'], ['🐘', 'Elephant'], ['🐒', 'Monkey'], ['🦒', 'Giraffe']]),
      quiz('Who says moo?', 'Who says “Moo”?', ['🐮 Cow', '🐶 Dog'], 0),
      discuss('Animal moves', 'Can you hop like a bunny? 🐰', 2),
      close('Roar-some job!', 'Make your favourite animal sound! 🦁'),
    ],
  }),
  bp({
    id: 'weather-seasons', name: 'Weather & Seasons', subject: 'Science', levels: PRE3, styles: ['pastel', 'classroom'], defaultTopic: 'Weather & Seasons',
    description: 'Weather words, four seasons and what we wear.',
    slides: [
      cover('WHAT’S THE WEATHER?', 'Sun, rain, wind and snow'),
      cards('Weather', [['☀️', 'Sunny'], ['🌧️', 'Rainy'], ['💨', 'Windy'], ['❄️', 'Snowy']]),
      cards('Four seasons', [['🌷', 'Spring'], ['🌞', 'Summer'], ['🍂', 'Autumn'], ['⛄', 'Winter']]),
      two('What do we wear?', 'Hot day ☀️', ['T-shirt', 'Hat', 'Sunscreen'], 'Cold day ❄️', ['Coat', 'Gloves', 'Scarf']),
      quiz('Rain or shine?', 'What do we need when it rains?', ['☂️ Umbrella', '🕶️ Sunglasses'], 0),
      discuss('Look outside', 'What is the weather like today?', 2),
      close('Weather watchers!', 'Draw today’s weather 🌈'),
    ],
  }),
  bp({
    id: 'my-body', name: 'My Body & Senses', subject: 'Science', levels: PRE, styles: ['rainbow', 'pastel'], defaultTopic: 'My Body',
    description: 'Body parts, the five senses and a Simon-says activity.',
    slides: [
      cover('ALL ABOUT ME', 'Look, listen, touch!'),
      cards('Parts of my body', [['👀', 'Eyes'], ['👂', 'Ears'], ['👃', 'Nose'], ['👄', 'Mouth'], ['✋', 'Hands'], ['🦶', 'Feet']]),
      vocab('My five senses', [['👀 See', 'with my eyes'], ['👂 Hear', 'with my ears'], ['👃 Smell', 'with my nose'], ['👅 Taste', 'with my tongue'], ['✋ Touch', 'with my hands']]),
      quiz('What do we hear with?', 'We hear with our…', ['👂 Ears', '👀 Eyes'], 0),
      discuss('Simon says', 'Touch your nose… now touch your toes!', 2),
      close('Healthy bodies!', 'Wash your hands before snack 🧼'),
    ],
  }),
  bp({
    id: 'alphabet-fun', name: 'Alphabet Fun', subject: 'English', levels: PRE, styles: ['pastel', 'rainbow'], defaultTopic: 'A, B, C',
    description: 'Letter-picture cards, letter tracing and a letter hunt.',
    slides: [
      cover('ABC TIME', 'Letters, sounds and pictures'),
      cards('A B C D', [['🍎', 'A is for Apple'], ['⚽', 'B is for Ball'], ['🐱', 'C is for Cat'], ['🐶', 'D is for Dog']]),
      cards('E F G H', [['🥚', 'E is for Egg'], ['🐟', 'F is for Fish'], ['🍇', 'G is for Grapes'], ['🏠', 'H is for House']]),
      quiz('Which starts with A?', 'Which word starts with “a”?', ['🍎 Apple', '🐟 Fish'], 0),
      steps('Write the letter', [['Look', 'See the letter'], ['Trace', 'Trace it with your finger'], ['Say', 'Say its sound'], ['Write', 'Write it!']]),
      discuss('Letter hunt', 'Find something that starts with the first letter of your name!', 2),
      close('Alphabet stars!', 'Sing the ABC song together 🎵'),
    ],
  }),
  bp({
    id: 'rhyme-time', name: 'Rhyme Time', subject: 'English', levels: PRE3, styles: ['crayon', 'pastel'], defaultTopic: 'Rhyme Time',
    description: 'Rhyming word pairs, rhyme quizzes and making our own rhymes.',
    slides: [
      cover('RHYME TIME', 'Words that sound alike'),
      vocab('Words that rhyme', [['🐱 Cat', 'rhymes with 🎩 Hat'], ['🐝 Bee', 'rhymes with 🌳 Tree'], ['🐸 Frog', 'rhymes with 🐶 Dog'], ['☀️ Sun', 'rhymes with 🏃 Run']]),
      quiz('Which one rhymes?', 'Which word rhymes with “cat”?', ['🎩 Hat', '🐶 Dog'], 0),
      quiz('Rhyme again', 'Which word rhymes with “bee”?', ['🌳 Tree', '🐟 Fish'], 0),
      bullets('Say it together', ['Twinkle, twinkle, little star,', 'How I wonder what you are!'], 'How I wonder what you are!'),
      discuss('Make a rhyme', 'Can you think of a word that rhymes with “ball”?', 2),
      close('Rhyme time stars!', 'Say a rhyme at home tonight ⭐'),
    ],
  }),
  bp({
    id: 'my-feelings', name: 'My Feelings', subject: 'Classroom', levels: PRE3, styles: ['pastel', 'classroom'], defaultTopic: 'My Feelings',
    description: 'Name feelings, calm-down steps and being a kind friend.',
    slides: [
      cover('FEELINGS', 'All feelings are okay'),
      cards('How do we feel?', [['😀', 'Happy'], ['😢', 'Sad'], ['😨', 'Scared'], ['😠', 'Angry'], ['😲', 'Surprised'], ['😌', 'Calm']]),
      steps('When I feel upset', [['Stop', 'Take a pause'], ['Breathe', 'Smell the flower, blow the candle'], ['Count', 'Count to 5'], ['Talk', 'Tell a grown-up']]),
      quiz('How does she feel?', 'Mia lost her toy. How does she feel?', ['😢 Sad', '😀 Happy'], 0),
      discuss('Kind friends', 'What can we do when a friend is sad?', 3),
      close('Feelings are okay!', 'Give yourself a big hug 🤗'),
    ],
  }),
  bp({
    id: 'routines', name: 'Classroom Routines', subject: 'Classroom', levels: PRE, styles: ['rainbow', 'pastel'], defaultTopic: 'Our Routines',
    description: 'Hand washing, class rules and tidy-up time, step by step.',
    slides: [
      cover('OUR ROUTINES', 'We know what to do!'),
      steps('Washing hands', [['Wet', 'Water on 💧'], ['Soap', 'Lots of bubbles 🧼'], ['Scrub', 'Count to 20'], ['Rinse', 'Wash it off 💦'], ['Dry', 'Use a towel']]),
      cards('Our class rules', [['👂', 'Listen'], ['🤝', 'Share'], ['🚶', 'Walk inside'], ['🧹', 'Tidy up']]),
      steps('Tidy-up time', [['Stop', 'Hear the song'], ['Pick up', 'Toys in boxes'], ['Check', 'Look around'], ['Sit', 'Circle time!']]),
      quiz('What comes first?', 'Before snack we…', ['🧼 Wash hands', '🛝 Go outside'], 0),
      close('Super helpers!', 'Great job following our routines ⭐'),
    ],
  }),
];

// ================================================================ ENGLISH
const english: Blueprint[] = [
  bp({
    id: 'sight-words', name: 'Sight Words', subject: 'English', levels: K2, styles: ['crayon', 'storybook'], defaultTopic: 'Sight Words',
    description: 'High-frequency words with example sentences and a fill-the-gap quiz.',
    slides: [
      cover('READ IT FAST', 'Words we see every day', 'Reading · {level}'),
      vocab('Read these words', [['the', 'The cat is big.'], ['and', 'Mom and Dad'], ['is', 'It is red.'], ['see', 'I see a bird.']]),
      vocab('More words', [['can', 'I can run.'], ['we', 'We play.'], ['you', 'You are kind.'], ['look', 'Look at me!']]),
      quiz('Pick the word', 'Which word completes: “I ___ a dog.”', ['see', 'the', 'and'], 0),
      discuss('Word hunt', 'Find the word “the” in our class book!', 2),
      close('Reading rockets!', 'Practise your words at home 🚀'),
    ],
  }),
  bp({
    id: 'parts-of-speech', name: 'Parts of Speech', subject: 'English', levels: P7, styles: ['storybook', 'notebook'], defaultTopic: 'Parts of Speech',
    description: 'Nouns, verbs, adjectives and adverbs with sort-and-spot quizzes.',
    slides: [
      cover('GRAMMAR', 'Every word has a job', 'English · {level}'),
      vocab('Word families', [['Noun', 'a person, place or thing: teacher, city, ball'], ['Verb', 'an action word: run, read, think'], ['Adjective', 'describes a noun: tall, blue, happy'], ['Adverb', 'describes a verb: quickly, softly, well']]),
      two('Nouns and verbs', 'Nouns', ['dog', 'school', 'pencil'], 'Verbs', ['jump', 'write', 'laugh']),
      quiz('Find the verb', 'Which word is the verb in “The bird sings loudly”?', ['bird', 'sings', 'loudly', 'the'], 1),
      quiz('Find the adjective', '“The tall girl laughed.” Which word is an adjective?', ['tall', 'girl', 'laughed', 'the'], 0),
      discuss('Your turn', 'Write a sentence with a noun, a verb and an adjective.', 4),
      close('Grammar heroes!', 'Colour-code the words in tonight’s reading'),
    ],
  }),
  bp({
    id: 'sentence-building', name: 'Sentence Building', subject: 'English', levels: K4, styles: ['crayon', 'notebook'], defaultTopic: 'Building Sentences',
    description: 'What makes a complete sentence, with fix-it practice.',
    slides: [
      cover('WRITE IT RIGHT', 'Capital, who, does, stop!', 'Writing · {level}'),
      steps('A good sentence', [['Capital', 'Start with a capital letter'], ['Who', 'Tell who or what'], ['Does', 'Tell what they do'], ['Stop', 'End with . ? or !']]),
      two('Sentence or not?', 'Sentence ✅', ['The dog runs.', 'I like apples.'], 'Not yet ❌', ['the big dog', 'running fast']),
      quiz('Fix it', 'Which is a complete sentence?', ['the red ball', 'The ball is red.', 'red ball is'], 1),
      discuss('Build a sentence', 'Use these words in a sentence: cat, sleeps, sofa', 3),
      close('Sentence superstars!', 'Write three sentences about your weekend'),
    ],
  }),
  bp({
    id: 'reading-comprehension', name: 'Reading Comprehension', subject: 'English', levels: P12, styles: ['storybook', 'notebook'], defaultTopic: 'Reading Comprehension',
    description: 'Reading strategies, a passage, main-idea and detail questions.',
    slides: [
      cover('READ & UNDERSTAND', 'Predict · Question · Summarise', 'Reading · {level}'),
      agenda('Reading strategies', ['Predict', 'Visualise', 'Question', 'Summarise']),
      steps('Before, during, after', [['Before', 'Look at the title and pictures'], ['During', 'Stop and ask questions'], ['After', 'Retell in your own words']]),
      picture('Read the passage', 'Paste a short passage here, or show it on the board.'),
      quiz('Main idea', 'What is the main idea of the passage?', OPTS, 1),
      quiz('Find the detail', 'Which detail supports the main idea?', OPTS, 2),
      discuss('Make a connection', 'Does this text remind you of something in your own life?', 3),
      close('Great readers!', 'Summarise the passage in three sentences'),
    ],
  }),
  bp({
    id: 'creative-writing', name: 'Creative Writing', subject: 'English', levels: UP12, styles: ['storybook', 'sunset'], defaultTopic: 'Creative Writing',
    description: 'Story mountain, writer’s toolkit, picture prompt and story starters.',
    slides: [
      cover('WRITERS’ WORKSHOP', 'Plan it, write it, make it shine', 'English · {level}'),
      steps('Story mountain', [['Opening', 'Characters and setting'], ['Build-up', 'Something starts to happen'], ['Problem', 'The big moment'], ['Resolution', 'How it is fixed'], ['Ending', 'How it ends']]),
      vocab('Writer’s toolkit', [['Show, don’t tell', '“Her hands shook” instead of “she was scared”'], ['Dialogue', 'Let your characters speak'], ['Senses', 'What can you see, hear and smell?'], ['Strong verbs', 'dashed, whispered, crept']]),
      picture('Picture prompt', 'Add an interesting picture. What happens next?'),
      two('Weak vs strong', 'Weak', ['The dog went down the road.'], 'Strong', ['The muddy dog raced down the empty road.']),
      discuss('Story starter', 'Finish this: “When I opened the door, I couldn’t believe…”', 5),
      close('Happy writing!', 'Draft your story opening tonight'),
    ],
  }),
  bp({
    id: 'poetry', name: 'Poetry', subject: 'English', levels: UP12, styles: ['storybook', 'mono'], defaultTopic: 'Poetry',
    description: 'Poetry terms, a famous line, poem types and writing a haiku.',
    slides: [
      cover('POETRY', 'Words with rhythm and feeling', 'English · {level}'),
      vocab('Poetry terms', [['Rhyme', 'words that end with the same sound'], ['Rhythm', 'the beat of a line'], ['Stanza', 'a group of lines, like a paragraph'], ['Imagery', 'words that paint a picture']]),
      quote('“Hope” is the thing with feathers – that perches in the soul.', 'Emily Dickinson'),
      two('Types of poems', 'Short forms', ['Haiku (5-7-5 syllables)', 'Limerick', 'Acrostic'], 'Longer forms', ['Free verse', 'Sonnet (14 lines)', 'Ballad']),
      quiz('Count the syllables', 'How many syllables does a haiku have in total?', ['14', '17', '12', '20'], 1, 'A haiku has 5 + 7 + 5 = 17 syllables.'),
      discuss('Write a haiku', 'Write a haiku about the weather today.', 5),
      close('Poets in the making!', 'Share your poem with a partner'),
    ],
  }),
  bp({
    id: 'esl-conversation', name: 'Speaking Practice (ESL)', subject: 'English', levels: K12, styles: ['coral', 'storybook'], defaultTopic: 'At the Restaurant',
    description: 'Key words, useful phrases, role-play and polite language.',
    slides: [
      cover('LET’S TALK', 'Listen · Repeat · Role-play', 'English · {level}'),
      vocab('Useful words', [['menu', 'a list of food you can order'], ['order', 'to ask for food'], ['bill', 'the paper that shows what to pay'], ['waiter', 'the person who serves you']]),
      two('Useful phrases', 'Customer', ['Can I have…, please?', 'How much is…?', 'The bill, please.'], 'Waiter', ['Are you ready to order?', 'Anything to drink?', 'Here you are.']),
      steps('Role-play', [['Read', 'Read the dialogue'], ['Practise', 'Say it with a partner'], ['Swap', 'Change roles'], ['Perform', 'Show the class']]),
      quiz('Choose the polite one', 'Which is the most polite?', ['Give me water.', 'Can I have some water, please?', 'Water!', 'I want water now.'], 1),
      discuss('Talk time', 'What is your favourite food to order?', 4),
      close('Great speaking!', 'Use one new phrase at home today'),
    ],
  }),
  bp({
    id: 'verb-tenses', name: 'Verb Tenses', subject: 'English', levels: UP12, styles: ['notebook', 'campus'], defaultTopic: 'Verb Tenses',
    description: 'Past, present and future; regular and irregular verbs.',
    slides: [
      cover('GRAMMAR', 'Past · Present · Future', 'English · {level}'),
      timeline('Past, present, future', [['Past', 'I walked'], ['Present', 'I walk'], ['Future', 'I will walk']]),
      two('Regular and irregular', 'Regular (-ed)', ['play → played', 'jump → jumped', 'talk → talked'], 'Irregular', ['go → went', 'eat → ate', 'see → saw']),
      quiz('Choose the tense', '“She will visit tomorrow.” Which tense is this?', ['Past', 'Present', 'Future'], 2),
      quiz('Past tense', 'What is the past tense of “run”?', ['runned', 'ran', 'running', 'runs'], 1),
      discuss('Time travel', 'Say one thing you did yesterday and one thing you will do tomorrow.', 3),
      close('Tense experts!', 'Rewrite a paragraph in the past tense'),
    ],
  }),
  bp({
    id: 'punctuation', name: 'Punctuation', subject: 'English', levels: P7, styles: ['notebook', 'crayon'], defaultTopic: 'Punctuation',
    description: 'Full stops, question marks, exclamation marks and commas.',
    slides: [
      cover('PUNCTUATION', 'Little marks, big meaning', 'Writing · {level}'),
      vocab('Punctuation marks', [['.  Full stop', 'ends a sentence'], ['?  Question mark', 'ends a question'], ['!  Exclamation mark', 'shows strong feeling'], [',  Comma', 'a short pause, or separates a list']]),
      two('Fix it', 'Before', ['where is my bag', 'i like cats dogs and fish'], 'After', ['Where is my bag?', 'I like cats, dogs and fish.']),
      quiz('Which mark?', '“What time is it__”', ['.', '?', '!', ','], 1),
      quiz('Comma check', 'Which sentence uses commas correctly?', ['I bought eggs milk, and bread.', 'I bought eggs, milk and bread.', 'I, bought eggs milk and bread.'], 1),
      close('Punctuation pros!', 'Check your writing for capitals and full stops'),
    ],
  }),
  bp({
    id: 'spelling-bee', name: 'Spelling Bee', subject: 'English', levels: P7, styles: ['crayon', 'magenta'], defaultTopic: 'Spelling Bee',
    description: 'A spelling game: pick the right spelling, one point per word.',
    slides: [
      cover('SPELLING BEE 🐝', 'Say it, spell it, say it again!', 'English · {level}'),
      bullets('How to play', ['Listen to the word', 'Say it, spell it, say it again', 'One point for each correct word'], 'Say it, spell it, say it again'),
      quiz('Word 1', 'Which spelling is correct?', ['freind', 'friend', 'frend'], 1),
      quiz('Word 2', 'Which spelling is correct?', ['because', 'becuase', 'becos'], 0),
      quiz('Word 3', 'Which spelling is correct?', ['beautiful', 'beutiful', 'beautifull'], 0),
      quiz('Word 4', 'Which spelling is correct?', ['necessery', 'neccessary', 'necessary'], 2),
      close('Bee-rilliant spellers!', 'Practise your tricky words at home 🐝'),
    ],
  }),
  bp({
    id: 'figurative-language', name: 'Figurative Language', subject: 'English', levels: UP12, styles: ['storybook', 'aurora'], defaultTopic: 'Figurative Language',
    description: 'Similes, metaphors, personification and hyperbole.',
    slides: [
      cover('WORD PLAY', 'Saying more than the words say', 'English · {level}'),
      vocab('Figures of speech', [['Simile', 'compares using like or as: as brave as a lion'], ['Metaphor', 'says one thing is another: time is money'], ['Personification', 'gives human traits: the wind whispered'], ['Hyperbole', 'huge exaggeration: I’ve told you a million times']]),
      quiz('Name it', '“The classroom was a zoo.”', ['Simile', 'Metaphor', 'Personification', 'Hyperbole'], 1),
      quiz('Name it again', '“The leaves danced in the wind.”', ['Simile', 'Metaphor', 'Personification', 'Hyperbole'], 2),
      discuss('Create your own', 'Write a simile about your favourite food.', 4),
      close('Wordsmiths!', 'Find three examples in your reading book'),
    ],
  }),
];

// ================================================================ SCIENCE
const science: Blueprint[] = [
  bp({
    id: 'life-cycles', name: 'Life Cycles', subject: 'Science', levels: K4, styles: ['forest', 'crayon'], defaultTopic: 'Life Cycles',
    description: 'Butterfly and frog life cycles with a what-comes-next quiz.',
    slides: [
      cover('LIFE CYCLES', 'How living things grow and change', 'Science · {level}'),
      steps('Butterfly life cycle', [['Egg', 'laid on a leaf 🥚'], ['Caterpillar', 'eats and grows 🐛'], ['Chrysalis', 'changes inside'], ['Butterfly', 'flies away 🦋']]),
      steps('Frog life cycle', [['Egg', 'frogspawn in water'], ['Tadpole', 'swims with a tail'], ['Froglet', 'grows legs'], ['Frog', 'lives on land and in water 🐸']]),
      quiz('What comes next?', 'Egg → Caterpillar → ?', ['Butterfly', 'Chrysalis', 'Tadpole'], 1),
      discuss('Compare', 'How are the butterfly and frog life cycles alike?', 3),
      close('Nature experts!', 'Draw the life cycle of an animal you like'),
    ],
  }),
  bp({
    id: 'plants', name: 'Parts of a Plant', subject: 'Science', levels: P, styles: ['forest', 'classroom'], defaultTopic: 'Parts of a Plant',
    description: 'Roots, stem, leaves and flower; what plants need; photosynthesis.',
    slides: [
      cover('PLANTS', 'How plants live and grow', 'Science · {level}'),
      vocab('Plant parts', [['🌱 Roots', 'take in water and hold the plant in the soil'], ['🌿 Stem', 'carries water up the plant'], ['🍃 Leaves', 'make food using sunlight'], ['🌸 Flower', 'makes seeds']]),
      steps('What plants need', [['Sunlight', 'energy ☀️'], ['Water', 'from the soil 💧'], ['Air', 'carbon dioxide'], ['Soil', 'nutrients']]),
      bullets('Photosynthesis', ['Leaves capture sunlight', 'They use water and carbon dioxide', 'They make sugar (food) and give off oxygen'], 'They make sugar (food) and give off oxygen'),
      quiz('Which part?', 'Which part of a plant makes food?', ['Roots', 'Stem', 'Leaves', 'Flower'], 2),
      discuss('Experiment idea', 'What would happen to a plant kept in the dark? Why?', 3),
      close('Green thumbs!', 'Observe a plant at home this week'),
    ],
  }),
  bp({
    id: 'solar-system', name: 'The Solar System', subject: 'Science', levels: P7, styles: ['tech', 'ocean'], defaultTopic: 'The Solar System',
    description: 'The Sun, inner and outer planets, and a space quiz.',
    slides: [
      cover('SPACE', 'Our neighbourhood in space', 'Science · {level}'),
      stats('Our solar system', [['1', 'Star: the Sun'], ['8', 'Planets'], ['4.6 billion', 'Years old']]),
      steps('Inner planets', [['Mercury', 'closest to the Sun'], ['Venus', 'the hottest planet'], ['Earth', 'our home'], ['Mars', 'the red planet']]),
      steps('Outer planets', [['Jupiter', 'the largest planet'], ['Saturn', 'famous for its rings'], ['Uranus', 'spins on its side'], ['Neptune', 'the windiest planet']]),
      quiz('Planet quiz', 'Which planet is the largest?', ['Earth', 'Saturn', 'Jupiter', 'Mars'], 2),
      quiz('True or false?', 'The Moon is a planet.', ['True', 'False'], 1, 'The Moon is Earth’s natural satellite.'),
      discuss('Imagine', 'If you could visit one planet, which would you choose and why?', 3),
      close('Space explorers!', 'Look for the Moon tonight 🌙'),
    ],
  }),
  bp({
    id: 'states-of-matter', name: 'States of Matter', subject: 'Science', levels: P7, styles: ['ocean', 'teal'], defaultTopic: 'States of Matter',
    description: 'Solids, liquids and gases; melting, freezing, evaporating, condensing.',
    slides: [
      cover('MATTER', 'Solid · Liquid · Gas', 'Science · {level}'),
      vocab('Three states', [['🧊 Solid', 'keeps its shape: ice, wood, rock'], ['💧 Liquid', 'flows and takes the shape of its container'], ['💨 Gas', 'spreads out to fill any space: steam, air']]),
      steps('Changing state', [['Melting', 'solid → liquid'], ['Freezing', 'liquid → solid'], ['Evaporating', 'liquid → gas'], ['Condensing', 'gas → liquid']]),
      stats('Water facts', [['0 °C', 'Water freezes'], ['100 °C', 'Water boils (at sea level)'], ['3', 'States of water']]),
      quiz('Which state?', 'Steam from a kettle is a…', ['Solid', 'Liquid', 'Gas'], 2),
      discuss('Observe', 'What happens to an ice cube on a warm plate? Why?', 3),
      close('Matter masters!', 'Find a solid, a liquid and a gas at home'),
    ],
  }),
  bp({
    id: 'human-body', name: 'Human Body Systems', subject: 'Science', levels: UP12, styles: ['coral', 'ocean'], defaultTopic: 'Human Body Systems',
    description: 'Body systems, amazing numbers and the journey of food.',
    slides: [
      cover('THE HUMAN BODY', 'Systems working together', 'Science · {level}'),
      vocab('Body systems', [['❤️ Circulatory', 'the heart and blood vessels move blood'], ['🌬️ Respiratory', 'the lungs take in oxygen'], ['🦴 Skeletal', 'bones support and protect the body'], ['🧠 Nervous', 'the brain and nerves send signals']]),
      stats('Amazing numbers', [['206', 'Bones in an adult'], ['~100,000', 'Heartbeats a day'], ['~20,000', 'Breaths a day']]),
      steps('The journey of food', [['Mouth', 'chewing'], ['Food pipe', 'swallowing'], ['Stomach', 'churning'], ['Intestines', 'absorbing nutrients'], ['Out', 'removing waste']]),
      quiz('Which organ?', 'Which organ pumps blood around the body?', ['Lungs', 'Heart', 'Brain', 'Stomach'], 1),
      discuss('Healthy habits', 'How can we keep our heart healthy?', 3),
      close('Body experts!', 'Count your heartbeats for one minute'),
    ],
  }),
  bp({
    id: 'ecosystems', name: 'Ecosystems & Food Chains', subject: 'Science', levels: UP, styles: ['forest', 'teal'], defaultTopic: 'Ecosystems & Food Chains',
    description: 'Producers, consumers, decomposers and a food chain.',
    slides: [
      cover('ECOSYSTEMS', 'Who eats whom?', 'Science · {level}'),
      vocab('Key words', [['Producer', 'makes its own food: plants'], ['Consumer', 'eats other living things'], ['Decomposer', 'breaks down dead matter: fungi, worms'], ['Habitat', 'the place where an organism lives']]),
      steps('A food chain', [['Sun', 'energy'], ['Grass', 'producer'], ['Grasshopper', 'primary consumer'], ['Frog', 'secondary consumer'], ['Hawk', 'top predator']]),
      two('Living and non-living', 'Biotic (living)', ['plants', 'animals', 'fungi'], 'Abiotic (non-living)', ['sunlight', 'water', 'temperature']),
      quiz('Food chain', 'In the chain grass → rabbit → fox, which is the producer?', ['Grass', 'Rabbit', 'Fox'], 0),
      discuss('What if?', 'What would happen if all the frogs disappeared from a pond?', 4),
      close('Eco-heroes!', 'Draw a food web for a pond'),
    ],
  }),
  bp({
    id: 'forces-motion', name: 'Forces & Motion', subject: 'Science', levels: UP12, styles: ['tech', 'chalkboard'], defaultTopic: 'Forces & Motion',
    description: 'Push, pull, gravity, friction, Newton’s laws and F = ma.',
    slides: [
      cover('FORCES', 'What makes things move?', 'Science · {level}'),
      vocab('Forces', [['Push & pull', 'forces that start, stop or change motion'], ['Gravity', 'pulls objects towards Earth'], ['Friction', 'slows moving things down'], ['Magnetism', 'attracts or repels some metals']]),
      bullets('Newton’s laws of motion', ['1. An object stays still or keeps moving unless a force acts on it', '2. Force = mass × acceleration (F = ma)', '3. Every action has an equal and opposite reaction'], '2. Force = mass × acceleration (F = ma)'),
      quiz('Which force?', 'What slows a book sliding across a table?', ['Gravity', 'Friction', 'Magnetism', 'Buoyancy'], 1),
      quiz('Calculate', 'A 2 kg ball accelerates at 3 m/s². What is the force?', ['5 N', '6 N', '1.5 N', '9 N'], 1, 'F = ma = 2 × 3 = 6 N.'),
      discuss('Real life', 'Where does friction help you every day?', 3),
      close('Force fans!', 'Try it: race toy cars on carpet and on a smooth floor'),
    ],
  }),
  bp({
    id: 'atoms-elements', name: 'Atoms & the Periodic Table', subject: 'Science', levels: SEC, styles: ['tech', 'campus'], defaultTopic: 'Atoms & the Periodic Table',
    description: 'Protons, neutrons, electrons, elements, metals and symbols.',
    slides: [
      cover('CHEMISTRY', 'The building blocks of everything', 'Chemistry · {level}'),
      vocab('Inside an atom', [['Proton', 'positive charge, in the nucleus'], ['Neutron', 'no charge, in the nucleus'], ['Electron', 'negative charge, around the nucleus'], ['Element', 'a substance made of one kind of atom']]),
      stats('The periodic table', [['118', 'Known elements'], ['H', 'Hydrogen: the lightest'], ['7', 'Periods (rows)']]),
      two('Metals and non-metals', 'Metals', ['Shiny', 'Conduct heat and electricity', 'e.g. iron, copper'], 'Non-metals', ['Usually dull', 'Poor conductors', 'e.g. oxygen, carbon']),
      quiz('Atomic number', 'The atomic number tells you the number of…', ['Neutrons', 'Protons', 'Molecules', 'Isotopes'], 1),
      quiz('Symbols', 'What is the chemical symbol for sodium?', ['S', 'So', 'Na', 'Sd'], 2, 'Na comes from the Latin “natrium”.'),
      close('Chemistry champions!', 'Learn the first 20 elements'),
    ],
  }),
  bp({
    id: 'cells', name: 'Cells', subject: 'Science', levels: SEC, styles: ['ocean', 'campus'], defaultTopic: 'Cells',
    description: 'Cell parts, plant vs animal cells, levels of organisation.',
    slides: [
      cover('BIOLOGY', 'The smallest unit of life', 'Biology · {level}'),
      vocab('Cell parts', [['Nucleus', 'controls the cell and holds DNA'], ['Cell membrane', 'controls what enters and leaves'], ['Cytoplasm', 'jelly where reactions happen'], ['Mitochondria', 'release energy (respiration)']]),
      two('Plant vs animal cells', 'Plant cells only', ['Cell wall', 'Chloroplasts', 'Large vacuole'], 'Both have', ['Nucleus', 'Cell membrane', 'Cytoplasm', 'Mitochondria']),
      steps('Levels of organisation', [['Cell', 'basic unit'], ['Tissue', 'similar cells'], ['Organ', 'tissues working together'], ['System', 'organs working together'], ['Organism', 'a living thing']]),
      quiz('Which part?', 'Where does photosynthesis happen?', ['Nucleus', 'Chloroplast', 'Mitochondria', 'Cell membrane'], 1),
      close('Cell scientists!', 'Label a plant cell and an animal cell'),
    ],
  }),
  bp({
    id: 'earth-science', name: 'Rocks, Volcanoes & Earthquakes', subject: 'Science', levels: UP, styles: ['sunset', 'sage'], defaultTopic: 'Our Changing Earth',
    description: 'Rock types, layers of the Earth and why earthquakes happen.',
    slides: [
      cover('EARTH SCIENCE', 'Rocks, volcanoes and earthquakes', 'Science · {level}'),
      vocab('Three rock types', [['Igneous', 'forms when magma or lava cools: granite, basalt'], ['Sedimentary', 'layers pressed together: sandstone'], ['Metamorphic', 'changed by heat and pressure: marble']]),
      steps('Inside the Earth', [['Crust', 'thin outer layer'], ['Mantle', 'hot, slowly flowing rock'], ['Outer core', 'liquid metal'], ['Inner core', 'solid metal']]),
      bullets('Why earthquakes happen', ['Earth’s crust is broken into tectonic plates', 'The plates slowly move and push against each other', 'Built-up stress is released as shaking'], 'Earth’s crust is broken into tectonic plates'),
      quiz('Rock quiz', 'Which type of rock forms from cooled lava?', ['Sedimentary', 'Igneous', 'Metamorphic'], 1),
      discuss('Stay safe', 'What should you do during an earthquake? (Drop, cover, hold on!)', 3),
      close('Geology experts!', 'Collect and sort three rocks'),
    ],
  }),
  bp({
    id: 'scientific-method', name: 'The Scientific Method', subject: 'Science', levels: P12, styles: ['teal', 'chalkboard'], defaultTopic: 'The Scientific Method',
    description: 'Question, hypothesis, fair test, analysis and conclusion.',
    slides: [
      cover('THINK LIKE A SCIENTIST', 'Ask · Predict · Test · Conclude', 'Science · {level}'),
      steps('The scientific method', [['Question', 'What do I want to know?'], ['Hypothesis', 'My prediction'], ['Experiment', 'A fair test'], ['Analyse', 'Look at the results'], ['Conclude', 'Was I right?']]),
      two('A fair test', 'Change one thing', ['The independent variable'], 'Keep the rest the same', ['Controlled variables', 'Measure the result (dependent variable)']),
      quiz('Fair test', 'To test whether sunlight helps plants grow, what should you change?', ['The amount of sunlight', 'The type of plant', 'The amount of water', 'The pot size'], 0),
      discuss('Design it', 'Plan a fair test: does salt make ice melt faster?', 5),
      close('Real scientists!', 'Write your hypothesis in your science journal'),
    ],
  }),
  bp({
    id: 'climate', name: 'Climate & Environment', subject: 'Science', levels: UP12, styles: ['forest', 'ocean'], defaultTopic: 'Climate & Environment',
    description: 'Greenhouse effect, causes and effects, and actions we can take.',
    slides: [
      cover('OUR PLANET', 'Understanding climate change', 'Science · {level}'),
      bullets('The greenhouse effect', ['The Sun warms the Earth', 'Greenhouse gases trap some of that heat', 'More greenhouse gases → a warmer planet'], 'More greenhouse gases → a warmer planet'),
      two('Causes and effects', 'Causes', ['Burning fossil fuels', 'Cutting down forests'], 'Effects', ['Rising temperatures', 'More extreme weather', 'Rising sea levels']),
      stats('Act locally', [['Reduce', 'Use less'], ['Reuse', 'Use things again'], ['Recycle', 'Turn waste into new things']]),
      quiz('Which helps?', 'Which action reduces carbon emissions?', ['Leaving lights on', 'Walking or cycling', 'Using more plastic', 'Burning rubbish'], 1),
      discuss('Our pledge', 'What is one thing our class can do for the planet?', 4),
      close('Planet protectors!', 'Track how much waste your family makes this week'),
    ],
  }),
];

// ================================================================ MATH
const math: Blueprint[] = [
  bp({
    id: 'addition-subtraction', name: 'Addition & Subtraction', subject: 'Math', levels: K2, styles: ['crayon', 'graphPaper'], defaultTopic: 'Adding and Taking Away',
    description: 'Counting, adding on, taking away and quick sums.',
    slides: [
      cover('MATH TIME', 'Put together, take away', 'Math · {level}'),
      count('Count them all', '🍓', 4),
      steps('Adding', [['Start', '3 apples'], ['Add', '+ 2 more'], ['Count', '1, 2, 3, 4, 5'], ['Answer', '3 + 2 = 5']]),
      steps('Taking away', [['Start', '5 balloons'], ['Take away', '2 fly away'], ['Count', 'what is left'], ['Answer', '5 − 2 = 3']]),
      quiz('Add it', '2 + 3 = ?', ['4', '5', '6'], 1),
      quiz('Take away', '6 − 1 = ?', ['5', '7', '4'], 0),
      close('Math stars!', 'Make up a number story at home'),
    ],
  }),
  bp({
    id: 'times-tables', name: 'Times Tables', subject: 'Math', levels: P, styles: ['graphPaper', 'crayon'], defaultTopic: 'Times Tables',
    description: 'What multiplication means, handy tricks and quick-fire rounds.',
    slides: [
      cover('MULTIPLY!', 'Groups of equal size', 'Math · {level}'),
      bullets('Multiplication is…', ['Repeated addition: 3 × 4 = 4 + 4 + 4', 'Equal groups', 'Order doesn’t matter: 3 × 4 = 4 × 3'], 'Order doesn’t matter: 3 × 4 = 4 × 3'),
      stats('Tricks to remember', [['× 1', 'The number stays the same'], ['× 10', 'Add a zero'], ['× 5', 'Ends in 0 or 5']]),
      quiz('Quick fire 1', '6 × 7 = ?', ['42', '36', '48', '49'], 0),
      quiz('Quick fire 2', '8 × 4 = ?', ['24', '32', '36', '28'], 1),
      quiz('Quick fire 3', '9 × 3 = ?', ['27', '21', '30', '24'], 0),
      close('Times tables champs!', 'Practise the 7 times table tonight'),
    ],
  }),
  bp({
    id: 'fractions', name: 'Fractions', subject: 'Math', levels: UP, styles: ['graphPaper', 'notebook'], defaultTopic: 'Fractions',
    description: 'Numerator, denominator, equivalent fractions and adding fractions.',
    slides: [
      cover('FRACTIONS', 'Parts of a whole', 'Math · {level}'),
      vocab('Fraction words', [['Numerator', 'top number: the parts we have'], ['Denominator', 'bottom number: equal parts in the whole'], ['Equivalent', 'same value: 1/2 = 2/4'], ['Improper', 'top is bigger than bottom: 5/4']]),
      bars('Comparing fractions', [['1/4', 25], ['1/3', 33], ['1/2', 50], ['3/4', 75]], 'Percent of the whole'),
      steps('Adding fractions', [['Check', 'Same denominator?'], ['Convert', 'Make equivalent fractions'], ['Add', 'Add the numerators'], ['Simplify', 'Reduce if you can']]),
      quiz('Equivalent', 'Which fraction equals 1/2?', ['2/3', '3/6', '1/4', '2/5'], 1),
      quiz('Add', '1/4 + 2/4 = ?', ['3/8', '3/4', '2/4', '1/2'], 1),
      close('Fraction fans!', 'Find fractions in a pizza or a chocolate bar 🍕'),
    ],
  }),
  bp({
    id: 'shapes-geometry', name: 'Shapes & Geometry', subject: 'Math', levels: P, styles: ['graphPaper', 'teal'], defaultTopic: 'Shapes & Geometry',
    description: '2D and 3D shapes, sides, faces and corners.',
    slides: [
      cover('GEOMETRY', 'Flat shapes and solid shapes', 'Math · {level}'),
      vocab('2D shapes', [['Triangle', '3 sides, 3 corners'], ['Square', '4 equal sides, 4 right angles'], ['Pentagon', '5 sides'], ['Hexagon', '6 sides']]),
      two('2D and 3D', '2D (flat)', ['circle', 'square', 'triangle'], '3D (solid)', ['sphere', 'cube', 'pyramid']),
      stats('Count the faces', [['6', 'Faces on a cube'], ['5', 'Faces on a square pyramid'], ['0', 'Corners on a sphere']]),
      quiz('Shape quiz', 'How many sides does a hexagon have?', ['5', '6', '8', '7'], 1),
      discuss('Shape hunt', 'Find three 3D shapes in our classroom.', 3),
      close('Shape detectives!', 'Build a 3D shape out of paper'),
    ],
  }),
  bp({
    id: 'measurement-time', name: 'Measurement & Time', subject: 'Math', levels: P, styles: ['graphPaper', 'classroom'], defaultTopic: 'Measurement & Time',
    description: 'Metric units, time facts and reading a clock.',
    slides: [
      cover('MEASURE IT', 'Length, mass, volume and time', 'Math · {level}'),
      vocab('Units', [['Centimetre (cm)', 'short lengths: a pencil'], ['Metre (m)', 'longer lengths: a room'], ['Kilogram (kg)', 'mass: a bag of rice'], ['Litre (L)', 'volume: a bottle of water']]),
      stats('Time facts', [['60', 'Seconds in a minute'], ['60', 'Minutes in an hour'], ['24', 'Hours in a day']]),
      steps('Reading a clock', [['Short hand', 'points to the hour'], ['Long hand', 'points to the minutes'], ['Count by 5s', 'each number = 5 minutes']]),
      quiz('Which unit?', 'What would you use to measure a pencil?', ['Kilometres', 'Centimetres', 'Litres', 'Kilograms'], 1),
      quiz('Time', 'How many minutes are in half an hour?', ['15', '30', '45', '60'], 1),
      close('Measuring masters!', 'Measure three things at home'),
    ],
  }),
  bp({
    id: 'data-graphs', name: 'Data & Graphs', subject: 'Math', levels: P7, styles: ['graphPaper', 'ocean'], defaultTopic: 'Data & Graphs',
    description: 'Read a bar graph, tally a survey and compare results.',
    slides: [
      cover('DATA', 'Collect · Show · Compare', 'Math · {level}'),
      bars('Our favourite fruits', [['Apple', 8], ['Banana', 5], ['Mango', 11], ['Orange', 4]], 'Number of students'),
      vocab('Graph words', [['Tally', 'marks used to count: ||||'], ['Bar graph', 'bars show amounts'], ['Axis', 'the labelled line on a graph'], ['Mode', 'the most common value']]),
      quiz('Read the graph', 'Which fruit is the most popular?', ['Apple', 'Banana', 'Mango', 'Orange'], 2),
      quiz('Compare', 'How many more students chose Mango than Apple?', ['2', '3', '4', '5'], 1),
      discuss('Class survey', 'Ask your table: what is your favourite colour? Make a tally.', 5),
      close('Data detectives!', 'Make a bar graph of your family’s favourite foods'),
    ],
  }),
  bp({
    id: 'ratios-percentages', name: 'Ratios & Percentages', subject: 'Math', levels: UP, styles: ['graphPaper', 'teal'], defaultTopic: 'Ratios & Percentages',
    description: 'Ratios, percent, decimals and finding a percentage of an amount.',
    slides: [
      cover('PERCENT', 'Out of one hundred', 'Math · {level}'),
      vocab('Key ideas', [['Ratio', 'compares amounts: 2 : 3'], ['Percent', 'out of 100: 25% = 25/100'], ['Decimal', '25% = 0.25'], ['Proportion', 'two equal ratios']]),
      stats('Handy percentages', [['50%', 'One half'], ['25%', 'One quarter'], ['10%', 'One tenth']]),
      steps('Find a percentage', [['Write', '25% of 80'], ['Convert', '25% = 0.25'], ['Multiply', '0.25 × 80'], ['Answer', '= 20']]),
      quiz('Percent', 'What is 10% of 250?', ['2.5', '25', '10', '50'], 1),
      quiz('Ratio', 'There are 6 boys and 9 girls. What is the ratio of boys to girls in simplest form?', ['6 : 9', '2 : 3', '3 : 2', '1 : 3'], 1),
      close('Percent pros!', 'Find three discounts in a shop advert'),
    ],
  }),
  bp({
    id: 'angles-triangles', name: 'Angles & Triangles', subject: 'Math', levels: SEC, styles: ['chalkboard', 'graphPaper'], defaultTopic: 'Angles & Triangles',
    description: 'Angle types, triangle facts and Pythagoras’ theorem.',
    slides: [
      cover('GEOMETRY', 'Angles, triangles and Pythagoras', 'Mathematics · {level}'),
      vocab('Types of angles', [['Acute', 'less than 90°'], ['Right', 'exactly 90°'], ['Obtuse', 'between 90° and 180°'], ['Reflex', 'between 180° and 360°']]),
      stats('Angle facts', [['180°', 'Angles in a triangle'], ['360°', 'Angles around a point'], ['90°', 'A right angle']]),
      two('Types of triangles', 'By sides', ['Equilateral: 3 equal', 'Isosceles: 2 equal', 'Scalene: none equal'], 'By angles', ['Acute', 'Right', 'Obtuse']),
      quiz('Missing angle', 'A triangle has angles of 50° and 60°. What is the third angle?', ['60°', '70°', '80°', '90°'], 1, '180 − 50 − 60 = 70°.'),
      quiz('Pythagoras', 'A right triangle has legs of 3 and 4. How long is the hypotenuse?', ['5', '6', '7', '12'], 0, '3² + 4² = 9 + 16 = 25, and √25 = 5.'),
      close('Angle aces!', 'Measure five angles with a protractor'),
    ],
  }),
  bp({
    id: 'probability', name: 'Probability', subject: 'Math', levels: SEC, styles: ['tech', 'graphPaper'], defaultTopic: 'Probability',
    description: 'The probability scale, outcomes, coins and dice.',
    slides: [
      cover('CHANCE', 'How likely is it?', 'Mathematics · {level}'),
      timeline('The probability scale', [['0', 'Impossible'], ['1/4', 'Unlikely'], ['1/2', 'Even chance'], ['3/4', 'Likely'], ['1', 'Certain']]),
      vocab('Key words', [['Outcome', 'a possible result'], ['Event', 'one or more outcomes'], ['Probability', 'favourable outcomes ÷ total outcomes'], ['Independent', 'one event doesn’t affect another']]),
      quiz('Coin toss', 'What is the probability of getting heads?', ['1/4', '1/2', '1', '0'], 1),
      quiz('Dice', 'What is the probability of rolling a 6 on a fair die?', ['1/6', '1/3', '1/2', '6'], 0),
      discuss('Experiment', 'Flip a coin 20 times. Do you get exactly 10 heads? Why or why not?', 5),
      close('Chance champions!', 'Record 50 dice rolls and compare with the theory'),
    ],
  }),
  bp({
    id: 'functions-graphs', name: 'Functions & Graphs', subject: 'Math', levels: ['upperSecondary'], styles: ['campus', 'tech'], defaultTopic: 'Linear Functions',
    description: 'Functions, slope and intercept, plotting y = mx + c.',
    slides: [
      cover('ALGEBRA', 'Straight-line graphs', 'Mathematics · {level}'),
      vocab('Key terms', [['Function', 'each input has exactly one output'], ['Slope (m)', 'rise over run'], ['y-intercept (c)', 'where the line crosses the y-axis'], ['Domain', 'all possible inputs']]),
      bullets('Straight-line graphs', ['Equation: y = mx + c', 'm tells you how steep the line is', 'c tells you where it crosses the y-axis'], 'Equation: y = mx + c'),
      steps('Plot a line', [['Table', 'choose x values'], ['Calculate', 'work out y'], ['Plot', 'mark the points'], ['Draw', 'join them with a ruler']]),
      quiz('Slope', 'What is the slope of y = 3x + 2?', ['2', '3', '5', '1/3'], 1),
      quiz('Intercept', 'Where does y = 3x + 2 cross the y-axis?', ['(0, 2)', '(0, 3)', '(2, 0)', '(3, 0)'], 0),
      close('Graphing gurus!', 'Plot y = 2x − 1 and y = −x + 4. Where do they meet?'),
    ],
  }),
  bp({
    id: 'mental-math', name: 'Mental Math Challenge', subject: 'Math', levels: P7, styles: ['magenta', 'crayon'], defaultTopic: 'Mental Math Challenge',
    description: 'A fast-paced game: five rounds, no paper, confetti for correct answers.',
    slides: [
      cover('BRAIN GAME', 'No paper. No calculators. Go!', 'Math · {level}'),
      bullets('Rules', ['No paper, no calculators', 'Answer as soon as you see the question', 'Points for speed and accuracy'], 'No paper, no calculators'),
      quiz('Round 1', '15 + 27 = ?', ['32', '42', '41', '52'], 1),
      quiz('Round 2', '100 − 37 = ?', ['63', '73', '67', '53'], 0),
      quiz('Round 3', '12 × 5 = ?', ['50', '60', '65', '70'], 1),
      quiz('Round 4', 'Half of 86 = ?', ['42', '43', '44', '46'], 1),
      quiz('Final round', '25% of 200 = ?', ['25', '40', '50', '75'], 2),
      close('Mental math masters!', 'Challenge someone at home!'),
    ],
  }),
];

export const SUBJECT_BLUEPRINTS: Blueprint[] = [...preschool, ...english, ...science, ...math];
