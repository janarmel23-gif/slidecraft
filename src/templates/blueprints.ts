import { ALL_LEVELS, K12_LEVELS, type LevelId, type Subject } from './levels';
import { SUBJECT_BLUEPRINTS } from './subjectBlueprints';

/**
 * Deck structures with starter copy. `{topic}` is replaced with the user's topic and `{level}` with the class level.
 * Copy is intentionally generic so it reads well for any subject; the AI phase will write
 * topic-specific copy with Claude.
 */
export type SlideSpec =
  | { kind: 'cover'; kicker?: string; title: string; subtitle: string; footer?: string }
  | { kind: 'agenda'; title: string; items: string[] }
  | { kind: 'section'; number: string; title: string; subtitle?: string }
  | { kind: 'bullets'; title: string; items: string[]; highlight?: string }
  | { kind: 'twoColumn'; title: string; left: { heading: string; items: string[] }; right: { heading: string; items: string[] } }
  | { kind: 'stats'; title: string; stats: { value: string; label: string }[] }
  | { kind: 'quote'; quote: string; author: string }
  | { kind: 'team'; title: string; people: { name: string; role: string }[] }
  | { kind: 'timeline'; title: string; steps: { label: string; text: string }[] }
  | { kind: 'bars'; title: string; bars: { label: string; value: number }[]; caption?: string }
  | { kind: 'imageText'; title: string; text: string }
  | { kind: 'closing'; title: string; subtitle: string }
  // ---- Teaching (interactive: reveals play on click in the slide show) ----
  /** Multiple choice or true/false. The correct answer is revealed on click with confetti. */
  | { kind: 'quiz'; title: string; question: string; options: string[]; answer: number; explanation?: string }
  /** Word cards: each meaning appears on click. */
  | { kind: 'vocab'; title: string; words: { term: string; meaning: string }[] }
  /** Numbered procedure shown as arrows. */
  | { kind: 'steps'; title: string; steps: { label: string; text: string }[] }
  /** Know / Want to know / Learned chart for the class to fill in. */
  | { kind: 'kwl'; title: string }
  /** A big question with Think · Pair · Share and a timer. */
  | { kind: 'discussion'; title: string; question: string; minutes: number }
  /** Big picture cards (emoji + word) that pop in one per click: colours, animals, feelings… */
  | { kind: 'cards'; title: string; cards: { emoji: string; label: string }[]; reveal?: boolean }
  /** Objects to count; they appear one by one and the number is revealed on click. */
  | { kind: 'countIt'; title: string; emoji: string; count: number };

export type Category = 'Teaching' | 'Business' | 'Education' | 'Marketing' | 'Report' | 'Personal' | 'Events';
export const CATEGORIES: Category[] = ['Teaching', 'Business', 'Education', 'Marketing', 'Report', 'Personal', 'Events'];

const OPTS = ['Option A: edit me', 'Option B: edit me', 'Option C: edit me', 'Option D: edit me'];
const teachingExtras: SlideSpec[] = [
  { kind: 'quiz', title: 'Quick check', question: 'Which statement about {topic} is correct?', options: OPTS, answer: 2, explanation: 'Tell students why this is the right answer.' },
  { kind: 'vocab', title: 'Key words', words: [{ term: 'Key word', meaning: 'A short, kid-friendly meaning.' }, { term: 'Key word', meaning: 'A short, kid-friendly meaning.' }, { term: 'Key word', meaning: 'A short, kid-friendly meaning.' }, { term: 'Key word', meaning: 'A short, kid-friendly meaning.' }] },
  { kind: 'discussion', title: 'Think · Pair · Share', question: 'What surprised you most about {topic}?', minutes: 3 },
  { kind: 'quiz', title: 'True or false?', question: 'Write a statement about {topic} here.', options: ['True', 'False'], answer: 0, explanation: 'Explain the answer in one sentence.' },
  { kind: 'steps', title: 'Step by step', steps: [{ label: 'Step 1', text: 'First, …' }, { label: 'Step 2', text: 'Next, …' }, { label: 'Step 3', text: 'Then, …' }, { label: 'Step 4', text: 'Finally, …' }] },
];
const words4 = (prefix = 'Key word') =>
  [1, 2, 3, 4].map((i) => ({ term: `${prefix} ${i}`, meaning: 'Write a short meaning students can remember.' }));

export interface Blueprint {
  id: string;
  /** School levels this deck suits (teaching templates). */
  levels?: LevelId[];
  subject?: Subject;
  /** The two gallery styles for this template (otherwise picked from the table in gallery.ts). */
  styles?: [string, string];
  name: string;
  category: Category;
  description: string;
  defaultTopic: string;
  slides: SlideSpec[];
  /** Extra slides used when the user asks for more slides than the blueprint has. */
  extras?: SlideSpec[];
}

const genericExtras: SlideSpec[] = [
  { kind: 'bullets', title: 'Key insight', items: ['What we learned about {topic}', 'Why it matters now', 'What changes as a result'] },
  { kind: 'twoColumn', title: 'Before and after', left: { heading: 'Today', items: ['Manual steps', 'Scattered information'] }, right: { heading: 'Tomorrow', items: ['Streamlined process', 'One shared view'] } },
  { kind: 'stats', title: 'By the numbers', stats: [{ value: '3×', label: 'Faster delivery' }, { value: '25%', label: 'Lower cost' }, { value: '98%', label: 'Satisfaction' }] },
  { kind: 'quote', quote: 'Great things are done by a series of small things brought together.', author: 'Vincent van Gogh' },
  { kind: 'imageText', title: 'Spotlight', text: 'Use this space to show a photo, a product shot or a diagram that brings {topic} to life.' },
];

export const BLUEPRINTS: Blueprint[] = [
  // ------------------------------------------------------------ Teaching
  {
    id: 'interactive-lesson', subject: 'Classroom', name: 'Interactive Lesson', category: 'Teaching', levels: K12_LEVELS, defaultTopic: 'The Water Cycle',
    description: 'Goals, key words, big idea, quick-check quizzes, discussion and exit ticket.',
    slides: [
      { kind: 'cover', kicker: 'TODAY WE LEARN', title: '{topic}', subtitle: 'Look, think, answer and share!', footer: 'Teacher Name · {level}' },
      { kind: 'agenda', title: 'Learning goals', items: ['Name the key ideas of {topic}', 'Explain how they connect', 'Answer quick-check questions', 'Share what you learned'] },
      { kind: 'vocab', title: 'Key words', words: words4() },
      { kind: 'bullets', title: 'The big idea', items: ['What {topic} is', 'Why it matters', 'Where we can see it'], highlight: 'Where we can see it' },
      { kind: 'steps', title: 'How it works', steps: [{ label: '1', text: 'First stage' }, { label: '2', text: 'Second stage' }, { label: '3', text: 'Third stage' }, { label: '4', text: 'Back to the start' }] },
      { kind: 'quiz', title: 'Quick check', question: 'Which sentence best describes {topic}?', options: OPTS, answer: 1, explanation: 'Explain why B is correct.' },
      { kind: 'quiz', title: 'True or false?', question: 'Write a true-or-false statement about {topic}.', options: ['True', 'False'], answer: 0 },
      { kind: 'discussion', title: 'Think · Pair · Share', question: 'Where do you see {topic} in your daily life?', minutes: 3 },
      { kind: 'kwl', title: 'KWL chart' },
      { kind: 'closing', title: 'Exit ticket', subtitle: 'Write one thing you learned about {topic} today.' },
    ],
    extras: teachingExtras,
  },
  {
    id: 'quiz-game', subject: 'Classroom', name: 'Quiz Review Game', category: 'Teaching', levels: K12_LEVELS, defaultTopic: 'Science Review',
    description: 'Team quiz with click-to-reveal answers and confetti.',
    slides: [
      { kind: 'cover', kicker: 'REVIEW GAME', title: '{topic} Quiz', subtitle: 'Teams ready? Pens up!', footer: 'Points for every correct answer' },
      { kind: 'bullets', title: 'How to play', items: ['Work in teams of 3–4', 'Read each question together', 'Agree on an answer before time runs out', 'One point per correct answer'], highlight: 'Agree on an answer before time runs out' },
      { kind: 'quiz', title: 'Question 1', question: 'Write question 1 about {topic}.', options: OPTS, answer: 0 },
      { kind: 'quiz', title: 'Question 2', question: 'Write question 2 about {topic}.', options: OPTS, answer: 2 },
      { kind: 'quiz', title: 'Question 3', question: 'Write question 3 about {topic}.', options: OPTS, answer: 3 },
      { kind: 'quiz', title: 'Question 4', question: 'True or false: write a statement here.', options: ['True', 'False'], answer: 1 },
      { kind: 'quiz', title: 'Bonus round', question: 'Write a challenge question about {topic}.', options: OPTS, answer: 1, explanation: 'Double points for this one!' },
      { kind: 'closing', title: 'Great job, everyone!', subtitle: 'Count your points: who is the champion?' },
    ],
    extras: teachingExtras,
  },
  {
    id: 'vocab-builder', subject: 'English', name: 'Vocabulary Builder', category: 'Teaching', levels: K12_LEVELS, defaultTopic: 'New Words',
    description: 'Click-to-reveal word cards, a matching quiz and sentence practice.',
    slides: [
      { kind: 'cover', kicker: 'WORD WORK', title: '{topic}', subtitle: 'Learn it, say it, use it', footer: 'English · {level}' },
      { kind: 'vocab', title: 'Word set 1', words: words4('Word') },
      { kind: 'vocab', title: 'Word set 2', words: [5, 6, 7, 8].map((i) => ({ term: `Word ${i}`, meaning: 'Write a short meaning students can remember.' })) },
      { kind: 'quiz', title: 'Match the meaning', question: 'Which word means “write the meaning here”?', options: ['Word 1', 'Word 2', 'Word 3', 'Word 4'], answer: 2 },
      { kind: 'discussion', title: 'Use it in a sentence', question: 'Pick two new words and use them in one sentence.', minutes: 4 },
      { kind: 'closing', title: 'Word wizards!', subtitle: 'Practise your words at home tonight.' },
    ],
    extras: teachingExtras,
  },
  {
    id: 'science-lab', subject: 'Science', name: 'Science Experiment', category: 'Teaching', levels: ['primary', 'upperPrimary', 'lowerSecondary', 'upperSecondary'], defaultTopic: 'Plant Growth Experiment',
    description: 'Question, hypothesis, materials, procedure, results and conclusion.',
    slides: [
      { kind: 'cover', kicker: 'LAB DAY', title: '{topic}', subtitle: 'Ask · Predict · Test · Learn', footer: 'Science · {level}' },
      { kind: 'bullets', title: 'Question and hypothesis', items: ['Question: what happens when …?', 'Hypothesis: I think … because …', 'Variable we change: …'], highlight: 'Hypothesis: I think … because …' },
      { kind: 'twoColumn', title: 'Materials and safety', left: { heading: 'Materials', items: ['Item one', 'Item two', 'Item three'] }, right: { heading: 'Safety rules', items: ['Wear goggles', 'Wash your hands', 'Ask before touching'] } },
      { kind: 'steps', title: 'Procedure', steps: [{ label: '1', text: 'Set up' }, { label: '2', text: 'Measure' }, { label: '3', text: 'Observe' }, { label: '4', text: 'Record' }] },
      { kind: 'bars', title: 'Our results', bars: [{ label: 'Day 1', value: 2 }, { label: 'Day 3', value: 5 }, { label: 'Day 5', value: 9 }, { label: 'Day 7', value: 14 }], caption: 'Height in centimetres' },
      { kind: 'quiz', title: 'What did we observe?', question: 'Which result supports our hypothesis?', options: OPTS, answer: 3 },
      { kind: 'closing', title: 'Conclusion', subtitle: 'Our hypothesis was … because …' },
    ],
    extras: teachingExtras,
  },
  {
    id: 'history-story', subject: 'Social Studies', name: 'History & Story Lesson', category: 'Teaching', levels: ['primary', 'upperPrimary', 'lowerSecondary', 'upperSecondary'], defaultTopic: 'Ancient Egypt',
    description: 'Timeline of events, a picture prompt, a quote and discussion.',
    slides: [
      { kind: 'cover', kicker: 'TRAVEL BACK IN TIME', title: '{topic}', subtitle: 'People, places and big moments', footer: 'Social Studies · {level}' },
      { kind: 'timeline', title: 'Key events', steps: [{ label: 'Long ago', text: 'Beginning' }, { label: 'Then', text: 'Big change' }, { label: 'Later', text: 'Turning point' }, { label: 'Today', text: 'What remains' }] },
      { kind: 'imageText', title: 'Picture this', text: 'Add a picture. Ask: what do you notice? What do you wonder?' },
      { kind: 'quote', quote: 'Those who cannot remember the past are condemned to repeat it.', author: 'George Santayana' },
      { kind: 'discussion', title: 'What would you do?', question: 'If you lived during {topic}, what job would you choose and why?', minutes: 3 },
      { kind: 'quiz', title: 'Quick check', question: 'Which event happened first?', options: OPTS, answer: 0 },
      { kind: 'closing', title: 'History detectives!', subtitle: 'Next time: more stories from {topic}' },
    ],
    extras: teachingExtras,
  },
  {
    id: 'math-solving', subject: 'Math', name: 'Math Problem Solving', category: 'Teaching', levels: ['primary', 'upperPrimary', 'lowerSecondary'], defaultTopic: 'Fractions',
    description: 'Strategy steps, worked example, your turn and checks.',
    slides: [
      { kind: 'cover', kicker: 'MATH TIME', title: '{topic}', subtitle: 'Read · Plan · Solve · Check', footer: 'Math · {level}' },
      { kind: 'steps', title: 'Problem-solving steps', steps: [{ label: 'Read', text: 'Understand the question' }, { label: 'Plan', text: 'Choose a strategy' }, { label: 'Solve', text: 'Work it out' }, { label: 'Check', text: 'Does it make sense?' }] },
      { kind: 'twoColumn', title: 'Example and your turn', left: { heading: 'Worked example', items: ['Write the problem', 'Show each step', 'Circle the answer'] }, right: { heading: 'Your turn', items: ['Try a similar problem', 'Compare with a partner'] } },
      { kind: 'quiz', title: 'Try this one', question: 'Write a {topic} problem here.', options: ['Answer A', 'Answer B', 'Answer C', 'Answer D'], answer: 1, explanation: 'Show the working on the board.' },
      { kind: 'quiz', title: 'True or false?', question: 'Write a {topic} statement here.', options: ['True', 'False'], answer: 1 },
      { kind: 'closing', title: 'Math stars!', subtitle: 'Homework: 5 practice problems on {topic}' },
    ],
    extras: teachingExtras,
  },
  {
    id: 'welcome-class', subject: 'Classroom', name: 'Welcome to Class', category: 'Teaching', levels: ALL_LEVELS, defaultTopic: 'Our Class',
    description: 'First day: meet the teacher, class rules, daily schedule and icebreaker.',
    slides: [
      { kind: 'cover', kicker: 'WELCOME!', title: 'Welcome to {topic}', subtitle: 'A brand-new year of learning', footer: 'Room 12 · {level}' },
      { kind: 'team', title: 'Meet your teacher', people: [{ name: 'Teacher Name', role: 'Your teacher' }, { name: 'Helper Name', role: 'Teaching assistant' }] },
      { kind: 'bullets', title: 'Our class rules', items: ['Be kind and respectful', 'Raise your hand to speak', 'Try your best every day', 'Take care of our classroom'], highlight: 'Try your best every day' },
      { kind: 'agenda', title: 'A day in our class', items: ['Morning meeting', 'Reading', 'Math', 'Lunch & play', 'Science', 'Goodbye circle'] },
      { kind: 'discussion', title: 'Get to know you', question: 'What is one fun fact about you?', minutes: 2 },
      { kind: 'closing', title: "Let's have a great year!", subtitle: 'Welcome to the team' },
    ],
    extras: teachingExtras,
  },
  // ---- Early years & primary ----
  {
    id: 'phonics', subject: 'English', name: 'Phonics & Letters', category: 'Teaching', levels: ['early', 'primary'], defaultTopic: 'The Letter B',
    description: 'Letter sounds, picture words, blending steps and a listening quiz.',
    slides: [
      { kind: 'cover', kicker: 'LET’S READ!', title: '{topic}', subtitle: 'Look · Say · Sound · Read', footer: 'Phonics · {level}' },
      { kind: 'vocab', title: 'Say the sound', words: [{ term: 'Bb', meaning: 'b-b-b like a bouncing ball' }, { term: 'Ball', meaning: 'We play with a ball' }, { term: 'Bat', meaning: 'A bat flies at night' }, { term: 'Bus', meaning: 'We ride the bus' }] },
      { kind: 'steps', title: 'Sound it out', steps: [{ label: 'Look', text: 'Look at the letters' }, { label: 'Say', text: 'Say each sound' }, { label: 'Blend', text: 'Push the sounds together' }, { label: 'Read', text: 'Read the word!' }] },
      { kind: 'quiz', title: 'Listen and choose', question: 'Which word starts with the same sound as “ball”?', options: ['Bed', 'Cat', 'Sun'], answer: 0 },
      { kind: 'discussion', title: 'Sound hunt', question: 'Find something in our classroom that starts with this sound!', minutes: 2 },
      { kind: 'closing', title: 'Super readers!', subtitle: 'Practise the sound at home tonight' },
    ],
    extras: teachingExtras,
  },
  {
    id: 'counting', subject: 'Math', name: 'Counting & Numbers', category: 'Teaching', levels: ['early', 'primary'], defaultTopic: 'Counting to 10',
    description: 'Big numbers, counting steps, a picture chart and “how many?” quizzes.',
    slides: [
      { kind: 'cover', kicker: 'NUMBER FUN', title: '{topic}', subtitle: 'Count with me!', footer: 'Math · {level}' },
      { kind: 'stats', title: 'Count with me', stats: [{ value: '1', label: 'one' }, { value: '2', label: 'two' }, { value: '3', label: 'three' }] },
      { kind: 'steps', title: 'How we count', steps: [{ label: 'Point', text: 'Touch each thing once' }, { label: 'Say', text: 'Say one number each time' }, { label: 'Stop', text: 'The last number is how many' }] },
      { kind: 'bars', title: 'Our class pets', bars: [{ label: 'Cats', value: 4 }, { label: 'Dogs', value: 6 }, { label: 'Fish', value: 3 }, { label: 'Birds', value: 2 }], caption: 'How many pets do we have?' },
      { kind: 'quiz', title: 'How many?', question: 'How many dogs are in our chart?', options: ['4', '6', '3'], answer: 1 },
      { kind: 'closing', title: 'Number stars!', subtitle: 'Count 10 things at home tonight' },
    ],
    extras: teachingExtras,
  },
  {
    id: 'show-tell', subject: 'English', name: 'Show and Tell', category: 'Teaching', levels: ['early', 'primary'], defaultTopic: 'My Favourite Toy',
    description: 'A child shares a special object; classmates ask questions.',
    slides: [
      { kind: 'cover', kicker: 'SHOW AND TELL', title: '{topic}', subtitle: 'By Student Name', footer: '{level}' },
      { kind: 'imageText', title: 'Look at this!', text: 'Add a photo of your object. What is it called?' },
      { kind: 'bullets', title: 'Tell us about it', items: ['Where did you get it?', 'Why is it special?', 'What do you do with it?'], highlight: 'Why is it special?' },
      { kind: 'discussion', title: 'Ask a question', question: 'What would you like to know?', minutes: 2 },
      { kind: 'closing', title: 'Thank you for sharing!', subtitle: 'Give a big clap!' },
    ],
    extras: teachingExtras,
  },
  {
    id: 'story-time', subject: 'English', name: 'Story Time', category: 'Teaching', levels: ['early', 'primary', 'upperPrimary'], defaultTopic: 'The Little Red Hen',
    description: 'Characters, setting, beginning-middle-end and story questions.',
    slides: [
      { kind: 'cover', kicker: 'STORY TIME', title: '{topic}', subtitle: 'Listen, imagine, retell', footer: 'Reading · {level}' },
      { kind: 'team', title: 'Meet the characters', people: [{ name: 'Main Character', role: 'The hero' }, { name: 'Friend', role: 'Helps out' }, { name: 'Problem', role: 'Makes trouble' }] },
      { kind: 'imageText', title: 'Where does it happen?', text: 'Add a picture of the setting. When and where does the story take place?' },
      { kind: 'steps', title: 'What happened?', steps: [{ label: 'Beginning', text: 'Who and where' }, { label: 'Middle', text: 'The problem' }, { label: 'End', text: 'How it was solved' }] },
      { kind: 'quiz', title: 'Story check', question: 'What was the problem in the story?', options: ['Option A', 'Option B', 'Option C'], answer: 1 },
      { kind: 'discussion', title: 'What do you think?', question: 'What would you do if you were the main character?', minutes: 3 },
      { kind: 'closing', title: 'The end!', subtitle: 'Draw your favourite part of the story' },
    ],
    extras: teachingExtras,
  },
  // ---- Upper primary & lower secondary ----
  {
    id: 'book-report', subject: 'English', name: 'Book Report', category: 'Teaching', levels: ['upperPrimary', 'lowerSecondary'], defaultTopic: 'Charlotte’s Web',
    description: 'Characters and setting, plot timeline, favourite quote and rating.',
    slides: [
      { kind: 'cover', kicker: 'BOOK REPORT', title: '{topic}', subtitle: 'By Student Name', footer: 'Reading · {level}' },
      { kind: 'twoColumn', title: 'Characters and setting', left: { heading: 'Characters', items: ['Main character', 'Supporting character', 'Antagonist'] }, right: { heading: 'Setting', items: ['Where it happens', 'When it happens'] } },
      { kind: 'timeline', title: 'The plot', steps: [{ label: 'Start', text: 'Introduction' }, { label: 'Rising', text: 'Conflict grows' }, { label: 'Climax', text: 'Turning point' }, { label: 'End', text: 'Resolution' }] },
      { kind: 'quote', quote: 'Write your favourite line from the book here.', author: 'Author Name' },
      { kind: 'stats', title: 'My rating', stats: [{ value: '★★★★☆', label: 'Overall' }, { value: '9/10', label: 'Characters' }, { value: 'Yes!', label: 'Would recommend' }] },
      { kind: 'closing', title: 'Read it yourself!', subtitle: 'Questions about the book?' },
    ],
    extras: teachingExtras,
  },
  {
    id: 'geography', subject: 'Social Studies', name: 'Countries & Places', category: 'Teaching', levels: ['primary', 'upperPrimary', 'lowerSecondary'], defaultTopic: 'Japan',
    description: 'Fast facts, map, landmarks and culture, plus a geography quiz.',
    slides: [
      { kind: 'cover', kicker: 'AROUND THE WORLD', title: '{topic}', subtitle: 'People, places and culture', footer: 'Geography · {level}' },
      { kind: 'stats', title: 'Fast facts', stats: [{ value: '???', label: 'Capital city' }, { value: '???', label: 'Population' }, { value: '???', label: 'Language' }] },
      { kind: 'imageText', title: 'Find it on the map', text: 'Add a map. Which continent is it on? What countries or oceans are nearby?' },
      { kind: 'twoColumn', title: 'Landmarks and culture', left: { heading: 'Famous places', items: ['Landmark one', 'Landmark two', 'Natural wonder'] }, right: { heading: 'Culture', items: ['Food', 'Festivals', 'Traditions'] } },
      { kind: 'quiz', title: 'Geography quiz', question: 'Which continent is {topic} in?', options: ['Asia', 'Europe', 'Africa', 'South America'], answer: 0 },
      { kind: 'closing', title: 'Explorers!', subtitle: 'Next stop: another country' },
    ],
    extras: teachingExtras,
  },
  {
    id: 'coding', subject: 'ICT', name: 'Coding & ICT', category: 'Teaching', levels: ['upperPrimary', 'lowerSecondary', 'upperSecondary'], defaultTopic: 'Loops and Algorithms',
    description: 'Algorithm steps, input/output, key terms and a debugging challenge.',
    slides: [
      { kind: 'cover', kicker: 'CODE CLUB', title: '{topic}', subtitle: 'Think like a computer', footer: 'ICT · {level}' },
      { kind: 'vocab', title: 'Key terms', words: [{ term: 'Algorithm', meaning: 'Step-by-step instructions to solve a problem' }, { term: 'Loop', meaning: 'Repeats instructions' }, { term: 'Variable', meaning: 'A named box that stores a value' }, { term: 'Bug', meaning: 'A mistake in code' }] },
      { kind: 'steps', title: 'Build an algorithm', steps: [{ label: 'Decompose', text: 'Break the problem down' }, { label: 'Order', text: 'Put steps in order' }, { label: 'Code', text: 'Write it in blocks or code' }, { label: 'Debug', text: 'Test and fix' }] },
      { kind: 'twoColumn', title: 'Input and output', left: { heading: 'Input', items: ['Keyboard', 'Sensor', 'User click'] }, right: { heading: 'Output', items: ['Screen', 'Sound', 'Robot movement'] } },
      { kind: 'quiz', title: 'Spot the bug', question: 'A loop should repeat 5 times but repeats 6. What is the likely bug?', options: ['Wrong start or end value', 'Wrong colour', 'Missing picture', 'Too many comments'], answer: 0 },
      { kind: 'discussion', title: 'Think it through', question: 'Where do you use algorithms in everyday life?', minutes: 3 },
      { kind: 'closing', title: 'Happy coding!', subtitle: 'Challenge: write an algorithm for making a sandwich' },
    ],
    extras: teachingExtras,
  },
  {
    id: 'equations', subject: 'Math', name: 'Algebra & Equations', category: 'Teaching', levels: ['lowerSecondary', 'upperSecondary'], defaultTopic: 'Solving Linear Equations',
    description: 'Solving steps, worked example vs. practice, and quick checks.',
    slides: [
      { kind: 'cover', kicker: 'ALGEBRA', title: '{topic}', subtitle: 'Balance both sides', footer: 'Mathematics · {level}' },
      { kind: 'steps', title: 'Steps to solve', steps: [{ label: 'Simplify', text: 'Expand and collect like terms' }, { label: 'Isolate', text: 'Move terms to one side' }, { label: 'Solve', text: 'Divide to find x' }, { label: 'Check', text: 'Substitute back' }] },
      { kind: 'twoColumn', title: 'Example and practice', left: { heading: 'Worked example', items: ['3x + 5 = 20', '3x = 15', 'x = 5'] }, right: { heading: 'Your turn', items: ['2x − 7 = 9', '5(x + 1) = 30'] } },
      { kind: 'quiz', title: 'Quick check', question: 'Solve: 4x − 3 = 13', options: ['x = 2.5', 'x = 4', 'x = 5', 'x = 16'], answer: 1, explanation: '4x = 16, so x = 4.' },
      { kind: 'quiz', title: 'True or false?', question: 'If 2x = 10, then x = 20.', options: ['True', 'False'], answer: 1, explanation: 'Divide both sides by 2: x = 5.' },
      { kind: 'closing', title: 'Well balanced!', subtitle: 'Homework: exercise set 4B' },
    ],
    extras: teachingExtras,
  },
  // ---- Secondary ----
  {
    id: 'essay-writing', subject: 'English', name: 'Essay Writing', category: 'Teaching', levels: ['lowerSecondary', 'upperSecondary'], defaultTopic: 'Persuasive Essays',
    description: 'Structure (thesis, evidence, analysis), strong vs weak, checklist.',
    slides: [
      { kind: 'cover', kicker: 'WRITING WORKSHOP', title: '{topic}', subtitle: 'Plan · Draft · Revise', footer: 'English · {level}' },
      { kind: 'steps', title: 'Essay structure', steps: [{ label: 'Hook', text: 'Grab attention' }, { label: 'Thesis', text: 'State your claim' }, { label: 'Evidence', text: 'Support each point' }, { label: 'Analysis', text: 'Explain why it matters' }, { label: 'Conclusion', text: 'Restate and close' }] },
      { kind: 'twoColumn', title: 'Strong vs weak thesis', left: { heading: 'Weak', items: ['Too broad', 'Just a fact', 'No position'] }, right: { heading: 'Strong', items: ['Specific claim', 'Arguable', 'Previews reasons'] } },
      { kind: 'bullets', title: 'Revision checklist', items: ['Each paragraph has one main idea', 'Evidence is cited', 'Transitions connect ideas', 'Spelling and grammar checked'], highlight: 'Evidence is cited' },
      { kind: 'quiz', title: 'Which is the best thesis?', question: 'Choose the strongest thesis statement.', options: ['Phones exist.', 'Schools should limit phone use in class because it improves focus.', 'Phones are interesting.', 'Some people like phones.'], answer: 1 },
      { kind: 'closing', title: 'Start writing!', subtitle: 'Draft due Friday' },
    ],
    extras: teachingExtras,
  },
  {
    id: 'exam-revision', subject: 'Classroom', name: 'Exam Revision', category: 'Teaching', levels: ['upperPrimary', 'lowerSecondary', 'upperSecondary'], defaultTopic: 'Biology Final Exam',
    description: 'Topics to review, exam facts, key terms, practice questions and tips.',
    slides: [
      { kind: 'cover', kicker: 'REVISION', title: '{topic}', subtitle: 'Review smart, not just hard', footer: '{level}' },
      { kind: 'agenda', title: 'Topics to review', items: ['Topic one', 'Topic two', 'Topic three', 'Topic four', 'Topic five', 'Topic six'] },
      { kind: 'stats', title: 'Exam at a glance', stats: [{ value: '90 min', label: 'Duration' }, { value: '60', label: 'Marks' }, { value: '3', label: 'Sections' }] },
      { kind: 'vocab', title: 'Key terms', words: words4('Term') },
      { kind: 'quiz', title: 'Practice question 1', question: 'Write a practice question about {topic}.', options: OPTS, answer: 2 },
      { kind: 'quiz', title: 'Practice question 2', question: 'Write another practice question.', options: OPTS, answer: 0 },
      { kind: 'bullets', title: 'Exam tips', items: ['Read every question twice', 'Plan your time per section', 'Show your working', 'Check your answers at the end'], highlight: 'Plan your time per section' },
      { kind: 'closing', title: 'You’ve got this!', subtitle: 'Good luck on exam day' },
    ],
    extras: teachingExtras,
  },
  {
    id: 'debate', subject: 'English', name: 'Class Debate', category: 'Teaching', levels: ['upperPrimary', 'lowerSecondary', 'upperSecondary'], defaultTopic: 'Homework Should Be Optional',
    description: 'The motion, for and against, debate format, timing and reflection.',
    slides: [
      { kind: 'cover', kicker: 'THIS HOUSE BELIEVES', title: '{topic}', subtitle: 'Class debate', footer: '{level}' },
      { kind: 'twoColumn', title: 'For and against', left: { heading: 'For (proposition)', items: ['Argument one', 'Argument two', 'Argument three'] }, right: { heading: 'Against (opposition)', items: ['Argument one', 'Argument two', 'Argument three'] } },
      { kind: 'steps', title: 'Debate format', steps: [{ label: 'Open', text: 'Opening statements' }, { label: 'Argue', text: 'Main speeches' }, { label: 'Rebut', text: 'Respond to the other side' }, { label: 'Close', text: 'Summaries' }, { label: 'Vote', text: 'Class decides' }] },
      { kind: 'timeline', title: 'Timing', steps: [{ label: '2 min', text: 'Opening' }, { label: '3 min', text: 'Speeches' }, { label: '2 min', text: 'Rebuttal' }, { label: '1 min', text: 'Closing' }] },
      { kind: 'discussion', title: 'Reflect', question: 'Which argument changed your mind the most, and why?', minutes: 4 },
      { kind: 'closing', title: 'Great debating!', subtitle: 'Vote now: for or against?' },
    ],
    extras: teachingExtras,
  },
  {
    id: 'research-project', subject: 'Science', name: 'Research Project', category: 'Teaching', levels: ['upperSecondary'], defaultTopic: 'Microplastics in Local Rivers',
    description: 'Research question, method, findings, limitations and references.',
    slides: [
      { kind: 'cover', kicker: 'RESEARCH PROJECT', title: '{topic}', subtitle: 'Student Name · Supervisor Name', footer: '{level}' },
      { kind: 'bullets', title: 'Research question', items: ['Main question: …?', 'Why this matters', 'Hypothesis or expected outcome'], highlight: 'Main question: …?' },
      { kind: 'steps', title: 'Method', steps: [{ label: 'Design', text: 'Plan the study' }, { label: 'Collect', text: 'Gather data' }, { label: 'Analyse', text: 'Find patterns' }, { label: 'Conclude', text: 'Answer the question' }] },
      { kind: 'bars', title: 'Findings', bars: [{ label: 'Site A', value: 12 }, { label: 'Site B', value: 31 }, { label: 'Site C', value: 18 }, { label: 'Site D', value: 44 }], caption: 'Particles per litre' },
      { kind: 'twoColumn', title: 'Limitations and next steps', left: { heading: 'Limitations', items: ['Small sample', 'One season only'] }, right: { heading: 'Next steps', items: ['More sites', 'Repeat in winter'] } },
      { kind: 'closing', title: 'Thank you', subtitle: 'References on the final page · Questions?' },
    ],
    extras: teachingExtras,
  },
  {
    id: 'literature', subject: 'English', name: 'Literature Analysis', category: 'Teaching', levels: ['lowerSecondary', 'upperSecondary'], defaultTopic: 'Romeo and Juliet',
    description: 'Key quote, themes and symbols, plot structure, author’s purpose.',
    slides: [
      { kind: 'cover', kicker: 'LITERATURE', title: '{topic}', subtitle: 'Themes, symbols and meaning', footer: 'English Literature · {level}' },
      { kind: 'quote', quote: 'Add a key quotation from the text here.', author: 'Author, Act/Chapter' },
      { kind: 'twoColumn', title: 'Themes and symbols', left: { heading: 'Themes', items: ['Theme one', 'Theme two', 'Theme three'] }, right: { heading: 'Symbols', items: ['Symbol: meaning', 'Symbol: meaning'] } },
      { kind: 'timeline', title: 'Plot structure', steps: [{ label: 'Exposition', text: 'Setup' }, { label: 'Rising action', text: 'Conflict' }, { label: 'Climax', text: 'Turning point' }, { label: 'Resolution', text: 'Outcome' }] },
      { kind: 'bullets', title: 'Author’s purpose', items: ['What message does the author send?', 'Which techniques create this effect?', 'How does context shape meaning?'], highlight: 'Which techniques create this effect?' },
      { kind: 'discussion', title: 'Seminar question', question: 'Is the ending inevitable? Use evidence from the text.', minutes: 5 },
      { kind: 'closing', title: 'Analysis complete', subtitle: 'Essay prompt on the next handout' },
    ],
    extras: teachingExtras,
  },
  // ---- All levels ----
  {
    id: 'health-pe', subject: 'PE & Health', name: 'Health & PE', category: 'Teaching', levels: ALL_LEVELS, defaultTopic: 'Healthy Habits',
    description: 'Warm-up rules, exercise circuit, health facts and reflection.',
    slides: [
      { kind: 'cover', kicker: 'MOVE & LEARN', title: '{topic}', subtitle: 'Strong body, happy mind', footer: 'Health & PE · {level}' },
      { kind: 'bullets', title: 'Safety first', items: ['Warm up before exercise', 'Drink water', 'Listen to your body', 'Respect others’ space'], highlight: 'Warm up before exercise' },
      { kind: 'steps', title: 'Exercise circuit', steps: [{ label: 'Jog', text: '1 minute' }, { label: 'Jump', text: '20 jumping jacks' }, { label: 'Stretch', text: '30 seconds' }, { label: 'Rest', text: 'Breathe slowly' }] },
      { kind: 'stats', title: 'Healthy numbers', stats: [{ value: '60 min', label: 'Activity a day' }, { value: '8 hrs', label: 'Sleep (or more)' }, { value: '5', label: 'Fruits & veg a day' }] },
      { kind: 'discussion', title: 'My healthy goal', question: 'What is one healthy habit you will try this week?', minutes: 2 },
      { kind: 'closing', title: 'Great effort!', subtitle: 'Keep moving every day' },
    ],
    extras: teachingExtras,
  },
  {
    id: 'art-music', subject: 'Arts', name: 'Art & Music', category: 'Teaching', levels: ALL_LEVELS, defaultTopic: 'Colour and Mood',
    description: 'Look at a work, learn terms, create step by step, gallery walk.',
    slides: [
      { kind: 'cover', kicker: 'CREATE!', title: '{topic}', subtitle: 'Look · Learn · Make · Share', footer: 'Arts · {level}' },
      { kind: 'imageText', title: 'Look closely', text: 'Add an artwork or play a piece of music. What do you notice? How does it make you feel?' },
      { kind: 'vocab', title: 'Art words', words: [{ term: 'Warm colours', meaning: 'Reds, oranges, yellows: energetic' }, { term: 'Cool colours', meaning: 'Blues, greens, purples: calm' }, { term: 'Contrast', meaning: 'Big differences that stand out' }, { term: 'Mood', meaning: 'The feeling a work creates' }] },
      { kind: 'steps', title: 'Make your own', steps: [{ label: 'Plan', text: 'Choose a mood' }, { label: 'Sketch', text: 'Draw lightly' }, { label: 'Colour', text: 'Pick matching colours' }, { label: 'Share', text: 'Explain your choices' }] },
      { kind: 'discussion', title: 'Gallery walk', question: 'Look at a classmate’s work. What mood do you see?', minutes: 5 },
      { kind: 'closing', title: 'Amazing artists!', subtitle: 'Display your work on the wall' },
    ],
    extras: teachingExtras,
  },
  // ------------------------------------------------------------ Other
  {
    id: 'business-project', name: 'Business Project', category: 'Business', defaultTopic: 'Business Project',
    description: 'Objectives, key numbers, roadmap and team.',
    slides: [
      { kind: 'cover', kicker: 'PROJECT PROPOSAL', title: '{topic}', subtitle: 'Strategy, milestones and expected results', footer: 'Presented by Your Team' },
      { kind: 'agenda', title: 'Agenda', items: ['Background', 'Objectives', 'Key numbers', 'Roadmap', 'Team'] },
      { kind: 'section', number: '01', title: 'Background', subtitle: 'Where we are today' },
      { kind: 'bullets', title: 'Objectives', items: ['Define a clear scope for {topic}', 'Deliver measurable value within two quarters', 'Build a repeatable, scalable process', 'Keep stakeholders aligned at every stage'], highlight: 'Deliver measurable value within two quarters' },
      { kind: 'stats', title: 'Key numbers', stats: [{ value: '120K', label: 'Customers reached' }, { value: '35%', label: 'Growth target' }, { value: '6 mo', label: 'Time to launch' }] },
      { kind: 'timeline', title: 'Roadmap', steps: [{ label: 'Q1', text: 'Research' }, { label: 'Q2', text: 'Build' }, { label: 'Q3', text: 'Launch' }, { label: 'Q4', text: 'Scale' }] },
      { kind: 'team', title: 'Our team', people: [{ name: 'Alex Rivera', role: 'Project Lead' }, { name: 'Sam Lee', role: 'Design' }, { name: 'Jordan Cruz', role: 'Engineering' }, { name: 'Taylor Kim', role: 'Marketing' }] },
      { kind: 'closing', title: 'Thank you', subtitle: 'Questions and discussion' },
    ],
    extras: genericExtras,
  },
  {
    id: 'group-project', subject: 'Classroom', name: 'Group Project', category: 'Education', levels: ['upperPrimary', 'lowerSecondary', 'upperSecondary'], defaultTopic: 'Group Project',
    description: 'Research question, findings, process and members.',
    slides: [
      { kind: 'cover', kicker: 'GROUP PROJECT', title: '{topic}', subtitle: 'Research, findings and recommendations', footer: 'Section A · Group 3' },
      { kind: 'agenda', title: 'What we will cover', items: ['Research question', 'Method', 'Findings', 'Process', 'Our members'] },
      { kind: 'bullets', title: 'Research question', items: ['What problem does {topic} address?', 'Who is affected and how?', 'What evidence did we collect?'], highlight: 'What problem does {topic} address?' },
      { kind: 'twoColumn', title: 'Findings', left: { heading: 'What we expected', items: ['A clear single cause', 'Quick improvements'] }, right: { heading: 'What we found', items: ['Several connected causes', 'Lasting change needs time'] } },
      { kind: 'timeline', title: 'Our process', steps: [{ label: 'Week 1', text: 'Plan' }, { label: 'Week 2', text: 'Research' }, { label: 'Week 3', text: 'Analyse' }, { label: 'Week 4', text: 'Present' }] },
      { kind: 'team', title: 'Group members', people: [{ name: 'Member One', role: 'Leader' }, { name: 'Member Two', role: 'Researcher' }, { name: 'Member Three', role: 'Writer' }, { name: 'Member Four', role: 'Designer' }] },
      { kind: 'closing', title: 'Thank you!', subtitle: 'Any questions?' },
    ],
    extras: genericExtras,
  },
  {
    id: 'pitch-deck', name: 'Pitch Deck', category: 'Business', defaultTopic: 'Startup Pitch',
    description: 'Problem, solution, market, traction and the ask.',
    slides: [
      { kind: 'cover', kicker: 'SEED ROUND', title: '{topic}', subtitle: 'Making something people love, simply', footer: 'Founders · 2026' },
      { kind: 'bullets', title: 'The problem', items: ['People waste hours on repetitive work', 'Existing tools are complex and costly', 'Teams lose context across apps'], highlight: 'People waste hours on repetitive work' },
      { kind: 'bullets', title: 'Our solution', items: ['One simple workspace for {topic}', 'Set up in minutes, no training', 'Works with the tools teams already use'], highlight: 'Set up in minutes, no training' },
      { kind: 'stats', title: 'Market opportunity', stats: [{ value: '$48B', label: 'Total market' }, { value: '$6B', label: 'Serviceable market' }, { value: '18%', label: 'Yearly growth' }] },
      { kind: 'bars', title: 'Traction', bars: [{ label: 'Jan', value: 20 }, { label: 'Feb', value: 32 }, { label: 'Mar', value: 45 }, { label: 'Apr', value: 61 }, { label: 'May', value: 84 }], caption: 'Monthly active teams (hundreds)' },
      { kind: 'team', title: 'The team', people: [{ name: 'Founder A', role: 'CEO' }, { name: 'Founder B', role: 'CTO' }, { name: 'Founder C', role: 'Design' }] },
      { kind: 'closing', title: 'Join us', subtitle: 'Raising $1.5M to grow the team and reach 10,000 customers' },
    ],
    extras: genericExtras,
  },
  {
    id: 'lesson', subject: 'Classroom', name: 'Lesson Plan', category: 'Education', levels: K12_LEVELS, defaultTopic: 'Introduction to Photosynthesis',
    description: 'Objectives, key ideas, activities and a recap.',
    slides: [
      { kind: 'cover', kicker: 'TODAY’S LESSON', title: '{topic}', subtitle: 'Learn it, try it, remember it', footer: '{level} · Science' },
      { kind: 'agenda', title: 'Learning objectives', items: ['Understand the key idea', 'Explain it in your own words', 'Apply it to an example', 'Check your understanding'] },
      { kind: 'section', number: '01', title: 'Key ideas', subtitle: 'The big picture of {topic}' },
      { kind: 'bullets', title: 'What you need to know', items: ['The main definition', 'How the parts work together', 'Where you see it in daily life'], highlight: 'Where you see it in daily life' },
      { kind: 'quote', quote: 'Tell me and I forget, teach me and I may remember, involve me and I learn.', author: 'Benjamin Franklin' },
      { kind: 'timeline', title: 'Class activities', steps: [{ label: '10 min', text: 'Warm-up' }, { label: '20 min', text: 'Explore' }, { label: '15 min', text: 'Practice' }, { label: '5 min', text: 'Exit ticket' }] },
      { kind: 'closing', title: 'Great work today!', subtitle: 'Homework: summarise {topic} in five sentences' },
    ],
    extras: genericExtras,
  },
  {
    id: 'marketing-plan', name: 'Marketing Plan', category: 'Marketing', defaultTopic: 'Spring Campaign',
    description: 'Goals, audience, channels, calendar and budget.',
    slides: [
      { kind: 'cover', kicker: 'MARKETING PLAN', title: '{topic}', subtitle: 'Goals, audience and channels', footer: 'Marketing Team' },
      { kind: 'stats', title: 'Campaign goals', stats: [{ value: '+40%', label: 'Website visits' }, { value: '5K', label: 'New sign-ups' }, { value: '3.5%', label: 'Conversion rate' }] },
      { kind: 'twoColumn', title: 'Audience and channels', left: { heading: 'Who we reach', items: ['Young professionals', 'Small business owners', 'Returning customers'] }, right: { heading: 'Where we reach them', items: ['Social media', 'Email newsletter', 'Partner events'] } },
      { kind: 'timeline', title: 'Campaign calendar', steps: [{ label: 'Week 1', text: 'Teaser' }, { label: 'Week 2', text: 'Launch' }, { label: 'Week 4', text: 'Promote' }, { label: 'Week 6', text: 'Review' }] },
      { kind: 'bars', title: 'Budget split', bars: [{ label: 'Social', value: 40 }, { label: 'Search', value: 25 }, { label: 'Email', value: 15 }, { label: 'Events', value: 20 }], caption: 'Share of budget (%)' },
      { kind: 'closing', title: "Let's make it happen", subtitle: 'Next step: approve budget and timeline' },
    ],
    extras: genericExtras,
  },
  {
    id: 'statistics', name: 'Statistics Report', category: 'Report', defaultTopic: 'Using Graphs to Represent Data',
    description: 'Headline numbers, charts and insights.',
    slides: [
      { kind: 'cover', kicker: 'DATA REPORT', title: '{topic}', subtitle: 'What the numbers tell us', footer: 'Analytics · Q3' },
      { kind: 'stats', title: 'Headline numbers', stats: [{ value: '1,240', label: 'Responses' }, { value: '72%', label: 'Positive' }, { value: '4.6', label: 'Average rating' }] },
      { kind: 'bars', title: 'Results by group', bars: [{ label: 'A', value: 48 }, { label: 'B', value: 72 }, { label: 'C', value: 35 }, { label: 'D', value: 60 }, { label: 'E', value: 81 }], caption: 'Score out of 100' },
      { kind: 'twoColumn', title: 'Comparison', left: { heading: 'Strengths', items: ['High satisfaction', 'Strong repeat use'] }, right: { heading: 'Opportunities', items: ['Onboarding time', 'Mobile experience'] } },
      { kind: 'bullets', title: 'Insights', items: ['Group E leads by a wide margin', 'Group C needs targeted support', 'Overall trend is improving'], highlight: 'Overall trend is improving' },
      { kind: 'closing', title: 'Thank you', subtitle: 'Full data set available on request' },
    ],
    extras: genericExtras,
  },
  {
    id: 'simple-project', name: 'Simple Project Presentation', category: 'Business', defaultTopic: 'Simple Project Presentation',
    description: 'A clean, minimal overview of any project.',
    slides: [
      { kind: 'cover', title: '{topic}', subtitle: 'Presented by Your Name', footer: 'www.yoursite.com' },
      { kind: 'bullets', title: 'Overview', items: ['What the project is', 'Why it matters', 'What success looks like'], highlight: 'What success looks like' },
      { kind: 'twoColumn', title: 'Scope', left: { heading: 'In scope', items: ['Core features', 'Launch plan'] }, right: { heading: 'Out of scope', items: ['Future phases', 'Integrations'] } },
      { kind: 'timeline', title: 'Milestones', steps: [{ label: 'Start', text: 'Kick-off' }, { label: 'Month 1', text: 'Prototype' }, { label: 'Month 2', text: 'Pilot' }, { label: 'Month 3', text: 'Release' }] },
      { kind: 'closing', title: 'Thank you', subtitle: 'your@email.com' },
    ],
    extras: genericExtras,
  },
  {
    id: 'portfolio', name: 'Portfolio', category: 'Personal', defaultTopic: 'Creative Portfolio',
    description: 'Showcase selected work and achievements.',
    slides: [
      { kind: 'cover', kicker: 'PORTFOLIO', title: '{topic}', subtitle: 'Selected work 2024–2026', footer: 'Your Name · Designer' },
      { kind: 'quote', quote: 'Design is not just what it looks like. Design is how it works.', author: 'Steve Jobs' },
      { kind: 'imageText', title: 'Project one', text: 'A short story about the challenge, your approach and the result. Add a photo on the left.' },
      { kind: 'imageText', title: 'Project two', text: 'Describe the brief, the process and what you are proud of. Swap in your best image.' },
      { kind: 'stats', title: 'Highlights', stats: [{ value: '40+', label: 'Projects' }, { value: '12', label: 'Awards' }, { value: '8 yrs', label: 'Experience' }] },
      { kind: 'closing', title: "Let's work together", subtitle: 'hello@yourname.com' },
    ],
    extras: genericExtras,
  },
  {
    id: 'workshop', name: 'Event & Workshop', category: 'Events', defaultTopic: 'Design Thinking Workshop',
    description: 'Schedule, speakers, venue and details.',
    slides: [
      { kind: 'cover', kicker: 'YOU ARE INVITED', title: '{topic}', subtitle: 'Saturday · 9:00 AM – 4:00 PM', footer: 'City Innovation Hub' },
      { kind: 'agenda', title: 'Schedule', items: ['Welcome & coffee', 'Keynote', 'Hands-on session', 'Lunch', 'Group showcase', 'Closing'] },
      { kind: 'team', title: 'Speakers', people: [{ name: 'Speaker One', role: 'Keynote' }, { name: 'Speaker Two', role: 'Facilitator' }, { name: 'Speaker Three', role: 'Panelist' }] },
      { kind: 'bullets', title: 'What to bring', items: ['Laptop or notebook', 'An open mind', 'A problem you want to solve'], highlight: 'A problem you want to solve' },
      { kind: 'closing', title: 'See you there!', subtitle: 'Register at events.example.com' },
    ],
    extras: genericExtras,
  },
  {
    id: 'thesis', subject: 'Classroom', name: 'Thesis Defense', category: 'Education', levels: ['upperSecondary'], defaultTopic: 'Thesis Defense',
    description: 'Background, methodology, results and conclusion.',
    slides: [
      { kind: 'cover', kicker: 'THESIS DEFENSE', title: '{topic}', subtitle: 'Candidate Name · Adviser Name', footer: 'Department · University' },
      { kind: 'agenda', title: 'Outline', items: ['Background', 'Problem statement', 'Methodology', 'Results', 'Conclusion'] },
      { kind: 'bullets', title: 'Background', items: ['Context of the study', 'Gap in existing research', 'Significance of {topic}'], highlight: 'Gap in existing research' },
      { kind: 'timeline', title: 'Methodology', steps: [{ label: 'Step 1', text: 'Design' }, { label: 'Step 2', text: 'Sampling' }, { label: 'Step 3', text: 'Data collection' }, { label: 'Step 4', text: 'Analysis' }] },
      { kind: 'bars', title: 'Results', bars: [{ label: 'Pre', value: 54 }, { label: 'Mid', value: 67 }, { label: 'Post', value: 83 }], caption: 'Mean scores' },
      { kind: 'bullets', title: 'Conclusion', items: ['Key finding one', 'Key finding two', 'Recommendations for future work'], highlight: 'Key finding one' },
      { kind: 'closing', title: 'Thank you', subtitle: 'Questions from the panel' },
    ],
    extras: genericExtras,
  },
  {
    id: 'product-launch', name: 'Product Launch', category: 'Marketing', defaultTopic: 'Product Launch',
    description: 'Introduce a product with features and launch plan.',
    slides: [
      { kind: 'cover', kicker: 'INTRODUCING', title: '{topic}', subtitle: 'The simplest way to get it done', footer: 'Launch event · 2026' },
      { kind: 'imageText', title: 'Meet the product', text: 'One sentence that explains what it is and who it is for. Place your hero image on the left.' },
      { kind: 'stats', title: 'Why people love it', stats: [{ value: '2 min', label: 'Setup' }, { value: '10×', label: 'Faster' }, { value: '4.9★', label: 'Rating' }] },
      { kind: 'twoColumn', title: 'Features', left: { heading: 'For individuals', items: ['Clean interface', 'Smart shortcuts'] }, right: { heading: 'For teams', items: ['Shared spaces', 'Admin controls'] } },
      { kind: 'timeline', title: 'Launch plan', steps: [{ label: 'Pre-launch', text: 'Waitlist' }, { label: 'Day 1', text: 'Launch' }, { label: 'Week 2', text: 'Press' }, { label: 'Month 1', text: 'Review' }] },
      { kind: 'closing', title: 'Available today', subtitle: 'Try it free at example.com' },
    ],
    extras: genericExtras,
  },
  {
    id: 'status-report', name: 'Weekly Status Report', category: 'Report', defaultTopic: 'Weekly Status Report',
    description: 'Progress, metrics, risks and next steps.',
    slides: [
      { kind: 'cover', kicker: 'STATUS UPDATE', title: '{topic}', subtitle: 'Week 48 · Team Alpha', footer: 'Confidential' },
      { kind: 'stats', title: 'This week', stats: [{ value: '18', label: 'Tasks done' }, { value: '3', label: 'In review' }, { value: '92%', label: 'On track' }] },
      { kind: 'twoColumn', title: 'Progress', left: { heading: 'Completed', items: ['Feature A shipped', 'Bug backlog halved'] }, right: { heading: 'In progress', items: ['Feature B design', 'Performance review'] } },
      { kind: 'bullets', title: 'Risks and blockers', items: ['Vendor delay on API access', 'One open role on the team'], highlight: 'Vendor delay on API access' },
      { kind: 'agenda', title: 'Next steps', items: ['Finish Feature B', 'Hire backend engineer', 'Prepare monthly review'] },
      { kind: 'closing', title: 'Thanks!', subtitle: 'Next update next Friday' },
    ],
    extras: genericExtras,
  },
  {
    id: 'about-me', name: 'About Me', category: 'Personal', defaultTopic: 'About Me',
    description: 'Introduce yourself: story, skills and goals.',
    slides: [
      { kind: 'cover', kicker: 'HELLO, I AM', title: 'Your Name', subtitle: '{topic}', footer: 'City · Country' },
      { kind: 'imageText', title: 'My story', text: 'Where I grew up, what I love to do and what brought me here today.' },
      { kind: 'stats', title: 'Fun facts', stats: [{ value: '3', label: 'Languages' }, { value: '12', label: 'Countries visited' }, { value: '∞', label: 'Cups of coffee' }] },
      { kind: 'bullets', title: 'Skills', items: ['Communication', 'Problem solving', 'Teamwork', 'Creativity'], highlight: 'Problem solving' },
      { kind: 'timeline', title: 'My journey', steps: [{ label: '2018', text: 'School' }, { label: '2021', text: 'University' }, { label: '2024', text: 'First job' }, { label: 'Next', text: 'Your goal' }] },
      { kind: 'closing', title: 'Nice to meet you!', subtitle: 'Let’s connect' },
    ],
    extras: genericExtras,
  },
  {
    id: 'company-profile', name: 'Company Profile', category: 'Business', defaultTopic: 'Company Profile',
    description: 'Mission, services, numbers and clients.',
    slides: [
      { kind: 'cover', kicker: 'COMPANY PROFILE', title: '{topic}', subtitle: 'Who we are and what we do', footer: 'Since 2010' },
      { kind: 'quote', quote: 'Our mission is to make work simpler, faster and more human.', author: 'Company Founder' },
      { kind: 'twoColumn', title: 'What we do', left: { heading: 'Services', items: ['Consulting', 'Design', 'Development'] }, right: { heading: 'Industries', items: ['Retail', 'Healthcare', 'Education'] } },
      { kind: 'stats', title: 'At a glance', stats: [{ value: '250+', label: 'Clients' }, { value: '14', label: 'Countries' }, { value: '120', label: 'Employees' }] },
      { kind: 'team', title: 'Leadership', people: [{ name: 'Leader One', role: 'CEO' }, { name: 'Leader Two', role: 'COO' }, { name: 'Leader Three', role: 'CFO' }, { name: 'Leader Four', role: 'CTO' }] },
      { kind: 'closing', title: 'Get in touch', subtitle: 'contact@company.com · +1 555 0100' },
    ],
    extras: genericExtras,
  },
];

BLUEPRINTS.push(...SUBJECT_BLUEPRINTS);

export const getBlueprint = (id: string) => BLUEPRINTS.find((b) => b.id === id) ?? BLUEPRINTS[0];
