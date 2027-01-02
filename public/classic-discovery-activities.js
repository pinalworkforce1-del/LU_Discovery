/* Approved Classic Discovery reflection prompts. Participant answers never leave the device during classroom testing. */
export const CLASSIC_DISCOVERY_ACTIVITIES=[
{
  "id": "strengthLens",
  "label": "Strengths in Action",
  "intro": "Explore the seven everyday examples on the shared screen. Which of these strengths can you recognize in yourself or want to develop?",
  "questions": [
    {
      "id": "examples",
      "prompt": "Which examples connect to strengths you have noticed or would like to explore? Select all that apply.",
      "type": "multi",
      "options": [
        "Problem Solving & Teaching",
        "Listening & Communication",
        "Troubleshooting & Persistence",
        "Creativity & Digital Skills",
        "Teamwork & Technical Thinking",
        "Helping, Learning & Patience",
        "Dependability & Supporting Others"
      ],
      "required": true,
      "max": 7,
      "min": 1,
      "allowOther": false,
      "exclusive": []
    }
  ]
},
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
