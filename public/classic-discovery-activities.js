/* Approved Classic Discovery reflection prompts. Participant answers never leave the device during classroom testing. */
export const CLASSIC_DISCOVERY_ACTIVITIES=[
  {
    "id": "strengths",
    "label": "Strengths",
    "intro": "Strengths can develop through natural tendencies, practice and experience. Look for recurring patterns, not just tasks you have completed. There are no right or wrong answers.",
    "questions": [
      {
        "id": "most_like_me",
        "prompt": "Which patterns feel most like you? Choose up to three.",
        "type": "multi",
        "options": [
          "I enjoy helping people.",
          "I stay calm when things get stressful.",
          "I like solving problems.",
          "I enjoy building or fixing things.",
          "I'm creative.",
          "I'm dependable.",
          "I enjoy learning new things.",
          "I work well with others.",
          "I like being organized.",
          "I enjoy leading others.",
          "I'm a good listener.",
          "I adapt quickly to change."
        ],
        "required": false,
        "max": 3,
        "min": null,
        "allowOther": true,
        "exclusive": []
      },
      {
        "id": "proudest_strength",
        "prompt": "Which strength are you proud of or would you like to explore further?",
        "type": "single",
        "options": [
          "I enjoy helping people.",
          "I stay calm when things get stressful.",
          "I like solving problems.",
          "I enjoy building or fixing things.",
          "I'm creative.",
          "I'm dependable.",
          "I enjoy learning new things.",
          "I work well with others.",
          "I like being organized.",
          "I enjoy leading others.",
          "I'm a good listener.",
          "I adapt quickly to change."
        ],
        "required": true,
        "max": null,
        "min": null,
        "allowOther": true,
        "exclusive": []
      },
      {
        "id": "strength_setting",
        "prompt": "Where have you noticed this possible strength? Choose all that apply.",
        "type": "multi",
        "options": [
          "At school",
          "At work",
          "At home",
          "Playing sports",
          "Helping family",
          "Volunteering",
          "With friends",
          "In another situation"
        ],
        "required": true,
        "max": null,
        "min": null,
        "allowOther": false,
        "exclusive": []
      },
      {
        "id": "strength_story",
        "prompt": "Describe a moment when you noticed this pattern. What felt engaging or natural? Where else might it show up? If you are unsure, what would you like to explore?",
        "type": "text",
        "options": [],
        "required": true,
        "max": null,
        "min": null,
        "allowOther": false,
        "exclusive": []
      },
      {
        "id": "growth_skill",
        "prompt": "Which skill would you like to develop further?",
        "type": "single",
        "options": [
          "Communication",
          "Leadership",
          "Problem Solving",
          "Teamwork",
          "Organization",
          "Creativity",
          "Confidence",
          "Adaptability",
          "Time Management",
          "Helping Others",
          "Technical Skills",
          "Learning New Things"
        ],
        "required": true,
        "max": null,
        "min": null,
        "allowOther": false,
        "exclusive": []
      }
    ]
  },
  {
    "id": "values",
    "label": "Values",
    "intro": "Your core values can help you recognize opportunities that fit your priorities.",
    "questions": [
      {
        "id": "guiding_stars",
        "prompt": "Choose five core values that matter most to you today.",
        "type": "multi",
        "options": [
          "Helping Others",
          "Independence",
          "Family",
          "Adventure",
          "Creativity",
          "Learning",
          "Stability",
          "Respect",
          "Leadership",
          "Financial Security",
          "Basic Needs & Safety"
        ],
        "required": false,
        "max": 5,
        "min": 5,
        "allowOther": false,
        "exclusive": []
      },
      {
        "id": "brightest_star",
        "prompt": "Which one of your five values is your highest priority right now?",
        "type": "single",
        "options": [
          "Helping Others",
          "Independence",
          "Family",
          "Adventure",
          "Creativity",
          "Learning",
          "Stability",
          "Respect",
          "Leadership",
          "Financial Security",
          "Basic Needs & Safety"
        ],
        "required": false,
        "max": null,
        "min": null,
        "allowOther": false,
        "exclusive": []
      },
      {
        "id": "value_reason",
        "prompt": "Why is this value your highest priority right now?",
        "type": "text",
        "options": [],
        "required": true,
        "max": null,
        "min": null,
        "allowOther": false,
        "exclusive": []
      }
    ]
  },
  {
    "id": "purpose",
    "label": "Purpose",
    "intro": "Look for the ideas and motivations that can keep you moving toward the future you want.",
    "questions": [
      {
        "id": "purpose_statement",
        "prompt": "Which kind of impact or motivation feels meaningful to you, regardless of the activity?",
        "type": "single",
        "options": [
          "Help others grow and gain confidence.",
          "Make a positive difference in someone’s life.",
          "Solve problems that matter.",
          "Build a better future for myself.",
          "Provide for people I care about.",
          "Overcome challenges and show myself what is possible.",
          "Create something meaningful.",
          "Leave things better than I found them.",
          "I am still exploring what feels meaningful."
        ],
        "required": true,
        "max": null,
        "min": null,
        "allowOther": true,
        "exclusive": []
      },
      {
        "id": "common_thread",
        "prompt": "Think of a moment that felt meaningful. What mattered about the outcome, and who or what benefited?",
        "type": "text",
        "options": [],
        "required": true,
        "max": null,
        "min": null,
        "allowOther": false,
        "exclusive": []
      },
      {
        "id": "five_years",
        "prompt": "In five years, what difference or progress would you like to have made in your own life or the lives of others?",
        "type": "text",
        "options": [],
        "required": true,
        "max": null,
        "min": null,
        "allowOther": false,
        "exclusive": []
      },
      {
        "id": "keep_going",
        "prompt": "What reason might help you keep moving toward a meaningful goal when circumstances are difficult?",
        "type": "single",
        "options": [
          "My future is worth working for.",
          "My family is counting on me.",
          "I want to prove to myself that I can succeed.",
          "Every small step matters.",
          "I want opportunities I didn't have before.",
          "I don't know yet…but I'm ready to find out."
        ],
        "required": true,
        "max": null,
        "min": null,
        "allowOther": true,
        "exclusive": []
      }
    ]
  },
  {
    "id": "support",
    "label": "Support",
    "intro": "Naming a challenge is a first step toward finding the people and resources that can help.",
    "questions": [
      {
        "id": "challenges",
        "prompt": "What challenges could make it harder for you to reach your goals over the next 6–12 months?",
        "type": "multi",
        "options": [
          "I don't have reliable transportation.",
          "I need help getting to work or training.",
          "I need to finish high school or earn my GED.",
          "I want more education or training.",
          "Money is a challenge right now.",
          "I need help paying for work-related expenses.",
          "Childcare or family responsibilities.",
          "Caring for someone else.",
          "Stable housing is a concern.",
          "Physical health.",
          "Mental health.",
          "Recovery.",
          "Balancing work, school, and family.",
          "I'm not sure where to start.",
          "I worry I'm not ready.",
          "Something else I'd like to discuss with my Career Coach.",
          "Food or other basic needs.",
          "Navigating justice-system requirements or community reentry.",
          "None at this time",
          "Prefer to discuss with my coach"
        ],
        "required": true,
        "max": null,
        "min": null,
        "allowOther": false,
        "exclusive": [
          "None at this time",
          "Prefer to discuss with my coach"
        ]
      },
      {
        "id": "biggest_difference",
        "prompt": "What support, if any, would make the biggest difference right now? You can also write “None at this time” or “Prefer to discuss with my coach.”",
        "type": "text",
        "options": [],
        "required": false,
        "max": null,
        "min": null,
        "allowOther": false,
        "exclusive": []
      }
    ]
  },
  {
    "id": "nextQuest",
    "label": "Next Steps",
    "intro": "Turn what you discovered into one clear next step.",
    "questions": [
      {
        "id": "goal",
        "prompt": "What is one goal that would move you closer to the future you want to build?",
        "type": "single",
        "options": [
          "Complete a Paid Work Experience",
          "Earn a credential",
          "Graduate High School / GED",
          "Get my driver's license",
          "Find a job",
          "Improve my résumé",
          "Practice interviewing",
          "Explore careers",
          "Attend college",
          "Complete training",
          "Start an apprenticeship",
          "Build confidence",
          "Find safe and stable housing",
          "Meet basic needs",
          "Arrange transportation or other support",
          "Talk with my coach about next steps"
        ],
        "required": true,
        "max": null,
        "min": null,
        "allowOther": true,
        "exclusive": []
      },
      {
        "id": "goal_reason",
        "prompt": "Why does that goal matter to you?",
        "type": "text",
        "options": [],
        "required": true,
        "max": null,
        "min": null,
        "allowOther": false,
        "exclusive": []
      }
    ]
  }
];

export const CLASSIC_STRENGTH_LENS=[
  {
    "id": "build-teach",
    "title": "Problem Solving & Teaching",
    "imageKey": "problem-solving-teaching",
    "happening": "A young person is building an electronics project with a child and helping them participate in the process.",
    "evidence": "They are working carefully with small parts, testing how pieces fit, and guiding someone else with patience.",
    "strengths": [
      "Problem solving",
      "Teaching",
      "Patience",
      "Technical thinking"
    ],
    "careers": "These strengths can show up in technical support, education, repair, manufacturing, and team training."
  },
  {
    "id": "listen-connect",
    "title": "Listening & Communication",
    "imageKey": "listening-communication",
    "happening": "Two young people are having a focused conversation at an outdoor table.",
    "evidence": "They are facing each other, listening closely, and taking turns sharing ideas instead of talking past one another.",
    "strengths": [
      "Listening",
      "Communication",
      "Empathy",
      "Building trust"
    ],
    "careers": "These strengths matter in customer service, healthcare, leadership, counseling, sales, and almost every team environment."
  },
  {
    "id": "repair-persist",
    "title": "Troubleshooting & Persistence",
    "imageKey": "troubleshooting-persistence",
    "happening": "A young adult experiencing homelessness troubleshoots a bicycle chain at a community bike workshop for another person.",
    "evidence": "They examine the mechanism, make adjustments and test whether the bike works.",
    "strengths": [
      "Troubleshooting",
      "Persistence",
      "Attention to detail",
      "Working with your hands"
    ],
    "careers": "These strengths can travel into automotive work, maintenance, construction, manufacturing, utilities, and IT support."
  },
  {
    "id": "create-design",
    "title": "Creativity & Digital Skills",
    "imageKey": "creativity-digital-skills",
    "happening": "A justice-involved young adult develops a design using shared materials in a workforce training program.",
    "evidence": "They refine their own idea, practicing creative and technical skills.",
    "strengths": [
      "Creativity",
      "Digital skills",
      "Visual thinking",
      "Focus"
    ],
    "careers": "These strengths can appear in design, marketing, media, engineering, architecture, communications, and technology."
  },
  {
    "id": "solve-together",
    "title": "Teamwork & Technical Thinking",
    "imageKey": "teamwork-technical-thinking",
    "happening": "A group of young people is working together on a wiring or electronics challenge.",
    "evidence": "One person is handling the equipment while the others observe, discuss, and contribute to the solution.",
    "strengths": [
      "Teamwork",
      "Technical thinking",
      "Cooperation",
      "Shared problem solving"
    ],
    "careers": "These strengths are valuable in skilled trades, IT, engineering, manufacturing, logistics, and project teams."
  },
  {
    "id": "learn-help",
    "title": "Helping, Learning & Patience",
    "imageKey": "helping-learning-patience",
    "happening": "A young person is preparing food alongside an older adult and learning through a shared task.",
    "evidence": "They are paying attention, contributing to the work, and building connection while learning from someone else.",
    "strengths": [
      "Helping others",
      "Learning",
      "Patience",
      "Following a process"
    ],
    "careers": "These strengths can show up in healthcare, hospitality, education, food service, community work, and caregiving."
  },
  {
    "id": "show-up",
    "title": "Dependability & Supporting Others",
    "imageKey": "dependability-supporting-others",
    "happening": "A young adult living in a temporary shelter reliably shows up to help an older neighbor carry supplies at a community meal site.",
    "evidence": "They follow through on a responsibility and contribute to another person’s well-being.",
    "strengths": [
      "Dependability",
      "Helping others",
      "Responsibility",
      "Initiative"
    ],
    "careers": "These strengths are essential in healthcare, customer service, operations, logistics, public service, and leadership."
  }
];
export const CLASSIC_STRENGTH_FIT=["Yes — this feels like me","Sometimes — it depends on the situation","Not yet — I haven't had much opportunity to use it","No — this doesn't really feel like me"];
