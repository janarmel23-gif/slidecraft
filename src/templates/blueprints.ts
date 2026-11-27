/**
 * Deck structures with starter copy. `{topic}` is replaced with the user's topic.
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
  | { kind: 'closing'; title: string; subtitle: string };

export type Category = 'Business' | 'Education' | 'Marketing' | 'Report' | 'Personal' | 'Events';
export const CATEGORIES: Category[] = ['Business', 'Education', 'Marketing', 'Report', 'Personal', 'Events'];

export interface Blueprint {
  id: string;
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
    id: 'group-project', name: 'Group Project', category: 'Education', defaultTopic: 'Group Project',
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
    id: 'lesson', name: 'Lesson Plan', category: 'Education', defaultTopic: 'Introduction to Photosynthesis',
    description: 'Objectives, key ideas, activities and a recap.',
    slides: [
      { kind: 'cover', kicker: 'TODAY’S LESSON', title: '{topic}', subtitle: 'Learn it, try it, remember it', footer: 'Class 7 · Science' },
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
    id: 'thesis', name: 'Thesis Defense', category: 'Education', defaultTopic: 'Thesis Defense',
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

export const getBlueprint = (id: string) => BLUEPRINTS.find((b) => b.id === id) ?? BLUEPRINTS[0];
