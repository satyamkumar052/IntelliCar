export const sampleDiscussions = [
  {
    _id: 'sample-first-car',
    title: 'Choosing a first car',
    content: 'I need five seats and have a budget of ₹12 lakh. How can I narrow down the options for city driving?',
    author: { name: 'Aarav' }, createdAt: '2026-06-12T10:00:00Z', tags: ['City', 'Budget'],
    replies: [
      { _id: 'compare', author: { name: 'Mira' }, createdAt: '2026-06-12T10:32:00Z',
        content: 'In AI match, choose City and set the budget and seats. Compare a few cars side by side to see the difference in monthly payments.' },
    ],
  },
  {
    _id: 'sample-renewals',
    title: 'Tracking renewals for two cars',
    content: 'Can I set different insurance reminders for each car in the garage?',
    author: { name: 'Mira' }, createdAt: '2026-06-10T06:20:00Z', tags: ['Insurance'], isResolved: true,
    replies: [
      { _id: 'reminder', author: { name: 'Ishaan' }, createdAt: '2026-06-10T07:15:00Z',
        content: 'Yes. Select each vehicle in Documents and choose Remind me on its insurance policy. Both reminders appear on the dashboard with the registration numbers.' },
    ],
  },
];
