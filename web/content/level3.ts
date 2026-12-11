// Level 3: Hand Combinations & Scoring Fundamentals
// Learn common winning hand patterns and basic scoring concepts

import {Lesson, QuizQuestion, Level} from './level1';

export const Level3: Level = {
  id: 3,
  title: "Hand Combinations & Scoring",
  description: "Learn common winning patterns and how hands are scored",
  recommendedAction: "Discover the patterns that score points.",
  unlockRequirement: "Complete Level 2",
  lessons: [
    // LESSON 1: Winning Hand Structure
    {
      id: "3-1",
      title: "What Makes a Winning Mahjong Hand?",
      subtitle: "Recognize a complete hand and check that it meets the minimum faan",
      content: [
        "In Hong Kong Mahjong, the most common complete shape has four sets and a pair.",
        "",
        "Count 14 tiles plus one extra tile per kong. Special shapes include Seven Pairs and Thirteen Orphans.",
        "",
        "The 4 sets can be any combination of:",
        "• Pungs (3 identical tiles)",
        "• Chows (3 consecutive tiles)",
        "• Kongs (4 identical tiles — counts as 1 set)",
        "",
        "The pair (2 identical tiles) is called the 'eyes' or 'head'.",
        "",
        "Example winning hand:",
        "• Pung of Red Dragons",
        "• Chow: 2-3-4 of Characters",
        "• Chow: 5-6-7 of Dots",
        "• Pung of North Winds",
        "• Pair of 8-Bamboo",
        "",
        "That makes 14 tiles. You still need to meet the minimum faan to declare a win."
      ],
      quiz: [
        {
          id: "q3-1-1",
          type: "multiple-choice",
          question: "How many tiles are in a standard complete hand with no kongs?",
          options: ["12", "13", "14", "16"],
          correctAnswer: "14",
          explanation: "4 sets (12 tiles) + 1 pair (2 tiles) = 14 tiles total."
        },
        {
          id: "q3-1-2",
          type: "multiple-choice",
          question: "Which of these is optional in a standard complete hand?",
          options: ["4 sets", "1 pair", "At least 1 Kong", "Two identical tiles for the pair"],
          correctAnswer: "At least 1 Kong",
          explanation: "Kongs are optional! You can win with 4 Pungs, or 4 Chows, or any mix. No Kong required."
        }
      ]
    },

    // LESSON 2: All Pungs Hand
    {
      id: "3-2",
      title: "All Pungs (對對和)",
      subtitle: "How to recognize four pungs or kongs and a pair in a complete hand",
      content: [
        "An ALL PUNGS hand (also called All Triplets) is exactly what it sounds like:",
        "",
        "4 pungs or kongs + 1 pair",
        "",
        "Example:",
        "• Pung of 3-Dots",
        "• Pung of 7-Bamboo",
        "• Pung of White Dragons",
        "• Pung of East Winds",
        "• Pair of South Winds",
        "",
        "All Pungs hands are worth extra points in most scoring systems.",
        "They're harder to get because you need so many identical tiles.",
        "",
        "Pro tip: If you have 2-3 pairs early, consider going for All Pungs!"
      ],
      tiles: ["dot-3", "dot-3", "dot-3", "bamboo-7", "bamboo-7", "bamboo-7", "dragon-white", "dragon-white", "dragon-white", "wind-east", "wind-east", "wind-east", "wind-south", "wind-south"],
      quiz: [
        {
          id: "q3-2-1",
          type: "multiple-choice",
          question: "In All Pungs, how many sets must be pungs or kongs?",
          options: ["2", "3", "4", "5"],
          correctAnswer: "4",
          explanation: "All Pungs requires four sets of identical tiles plus one pair. A kong counts as one set."
        }
      ]
    },

    // LESSON 3: All Chows Hand
    {
      id: "3-3",
      title: "All Chows (平和)",
      subtitle: "How to win with four sequences and a pair",
      content: [
        "In All Chows, all four sets are sequences.",
        "",
        "4 CHOWS + 1 PAIR",
        "",
        "Example:",
        "• Chow: 1-2-3 of Dots",
        "• Chow: 4-5-6 of Dots",
        "• Chow: 2-3-4 of Bamboo",
        "• Chow: 6-7-8 of Characters",
        "• Pair of 5-Bamboo",
        "",
        "All Chows just needs 4 chows + 1 pair — nothing else restricts it.",
        "Any pair, including honors, works. The pattern earns one faan whether you win by discard or self-draw. Concealed and self-drawn wins can earn additional faan.",
        "",
        "All Chows is a common, flexible hand pattern."
      ],
      tiles: ["dot-1", "dot-2", "dot-3", "dot-4", "dot-5", "dot-6", "bamboo-2", "bamboo-3", "bamboo-4", "character-6", "character-7", "character-8", "bamboo-5", "bamboo-5"],
      quiz: [
        {
          id: "q3-3-1",
          type: "multiple-choice",
          question: "Can an All Chows hand contain a Pung?",
          options: ["Yes, one Pung is allowed", "No, only Chows allowed", "Yes, if it's a Kong", "Only in Chinese variants"],
          correctAnswer: "No, only Chows allowed",
          explanation: "All Chows means ALL sequences. No Pungs, no Kongs — just Chows and a pair."
        }
      ]
    },

    // LESSON 4: Mixed Hand
    {
      id: "3-4",
      title: "Mixed Hand",
      subtitle: "Learn how to combine pungs and chows in one mahjong hand",
      content: [
        "A mixed hand contains at least one pung and one chow.",
        "",
        "Examples:",
        "",
        "Hand A (2 Pungs, 2 Chows):",
        "• Pung of Red Dragons",
        "• Pung of East Winds",
        "• Chow: 2-3-4 of Bamboo",
        "• Chow: 6-7-8 of Dots",
        "• Pair of 9-Characters",
        "",
        "Hand B (1 Pung, 3 Chows):",
        "• Pung of Green Dragons",
        "• Chow: 1-2-3 of Characters",
        "• Chow: 4-5-6 of Characters",
        "• Chow: 7-8-9 of Bamboo",
        "• Pair of North Winds",
        "",
        "Mixed hands are easier to achieve than All Pungs or All Chows."
      ],
      quiz: [
        {
          id: "q3-4-1",
          type: "multiple-choice",
          question: "Which hand configuration is most common?",
          options: ["All Pungs", "All Chows", "Mixed (Pungs + Chows)", "Seven Pairs"],
          correctAnswer: "Mixed (Pungs + Chows)",
          explanation: "Mixed hands are most flexible and easiest to build. All Pungs and All Chows are special patterns that are harder to achieve."
        }
      ]
    },

    // LESSON 5: Honors & Suit Mix
    {
      id: "3-5",
      title: "Using Honor Tiles",
      subtitle: "Winds and Dragons in your hand",
      content: [
        "Winds and dragons can form pairs, pungs and kongs. They cannot form chows.",
        "",
        "This makes them predictable but valuable.",
        "",
        "Example hand with honors:",
        "• Pung of Red Dragons (honor)",
        "• Pung of East Winds (honor)",
        "• Chow: 3-4-5 of Dots (suit)",
        "• Chow: 6-7-8 of Bamboo (suit)",
        "• Pair of White Dragons (honor)",
        "",
        "This hand has:",
        "• 2 honor pungs and 1 honor pair",
        "• 2 Suit sets (2 Chows)",
        "",
        "Honor tiles are worth points in most scoring systems.",
        "Dragon pungs and pungs of your seat wind or the prevailing wind earn faan."
      ],
      tiles: ["dragon-red", "dragon-red", "dragon-red", "wind-east", "wind-east", "wind-east", "dot-3", "dot-4", "dot-5", "bamboo-6", "bamboo-7", "bamboo-8", "dragon-white", "dragon-white"],
      quiz: [
        {
          id: "q3-5-1",
          type: "multiple-choice",
          question: "Can Winds form a Chow?",
          options: ["Yes: East-South-West", "Yes: East-South-North", "No, Winds cannot form sequences", "Only in Hong Kong rules"],
          correctAnswer: "No, Winds cannot form sequences",
          explanation: "Honor tiles (Winds and Dragons) cannot form sequences. They can form pairs, pungs or kongs."
        }
      ]
    },

    // LESSON 6: Basic Scoring Concepts
    {
      id: "3-6",
      title: "How Scoring Works",
      subtitle: "How dragon sets, self-draws and special patterns affect your score",
      content: [
        "Scoring in mahjong varies by region, but the basics are similar:",
        "",
        "1. BASE POINTS",
        "Every hand has a base value based on:",
        "• What sets it contains (Pungs of Dragons are worth more)",
        "• How the hand was won (self-drawn vs discard)",
        "• Whether the hand was 'concealed' (no open sets)",
        "",
        "2. DOUBLES (FAN)",
        "Special patterns multiply the score:",
        "• All Pungs: 3 fan",
        "• All Chows: 1 fan",
        "• A pung or kong of each dragon makes Big Three Dragons, a limit hand.",
        "",
        "3. LIMIT HANDS",
        "Rare hands score maximum points:",
        "• All Honors (all tiles are Winds/Dragons)",
        "• All Terminals (all 1s and 9s)",
        "• Nine Gates (specific 1-9 pattern)",
        "",
        "Don't worry about exact numbers yet — just know that special patterns = more points!"
      ],
      quiz: [
        {
          id: "q3-6-1",
          type: "multiple-choice",
          question: "Which set earns the one-faan dragon bonus?",
          options: ["A chow of Dots", "A pung of Green Dragons", "A pung of 5 Bamboo", "A pung of East Winds"],
          correctAnswer: "A pung of Green Dragons",
          explanation: "A pung or kong of any dragon earns a dragon bonus. A wind set earns a wind bonus only when it matches the seat or prevailing wind."
        }
      ]
    },

    // LESSON 7: Hand Building Practice
    {
      id: "3-7",
      title: "Build a Winning Hand",
      subtitle: "Use the set builder to practice combining four sets and a pair",
      content: [
        "Time to practice building complete winning hands!",
        "",
        "Remember the formula: 4 SETS + 1 PAIR",
        "",
        "Try building:",
        "• An All Pungs hand",
        "• An All Chows hand",
        "• A Mixed hand",
        "• A hand with multiple honor Pungs",
        "",
        "Tips:",
        "• Start by picking your pair (2 identical tiles)",
        "• Then build 4 sets around it",
        "• Remember: Chows only work with suit tiles",
        "• Honors can only be Pungs/Kongs"
      ],
      interactiveType: 'set-builder',
      interactiveData: {
        availableTileIds: [
          // Full set for hand building
          "dot-1", "dot-2", "dot-3", "dot-4", "dot-5", "dot-6", "dot-7", "dot-8", "dot-9",
          "dot-1", "dot-2", "dot-3", "dot-4", "dot-5", "dot-6", "dot-7", "dot-8", "dot-9",
          "bamboo-1", "bamboo-2", "bamboo-3", "bamboo-4", "bamboo-5", "bamboo-6", "bamboo-7", "bamboo-8", "bamboo-9",
          "bamboo-1", "bamboo-2", "bamboo-3", "bamboo-4", "bamboo-5", "bamboo-6", "bamboo-7", "bamboo-8", "bamboo-9",
          "character-1", "character-2", "character-3", "character-4", "character-5", "character-6", "character-7", "character-8", "character-9",
          "character-1", "character-2", "character-3", "character-4", "character-5", "character-6", "character-7", "character-8", "character-9",
          // Multiple copies of honors
          "wind-east", "wind-east", "wind-east", "wind-east",
          "wind-south", "wind-south", "wind-south", "wind-south",
          "wind-west", "wind-west", "wind-west", "wind-west",
          "wind-north", "wind-north", "wind-north", "wind-north",
          "dragon-red", "dragon-red", "dragon-red", "dragon-red",
          "dragon-green", "dragon-green", "dragon-green", "dragon-green",
          "dragon-white", "dragon-white", "dragon-white", "dragon-white",
        ]
      }
    },

    // LESSON 8: Summary
    {
      id: "3-8",
      title: "Mahjong Hand Patterns Quiz",
      subtitle: "Review which tiles can form a chow and how to recognize common winning hands",
      content: [
        "🎉 You now understand how winning hands are built!",
        "",
        "Quick recap:",
        "• Standard shape = 4 sets + 1 pair (14 tiles plus one per kong)",
        "• All Pungs = 4 pungs or kongs + pair",
        "• All Chows = 4 Chows + pair (flexible)",
        "• Mixed = any combo of Pungs/Chows + pair",
        "• Dragon sets and matching wind sets score fan",
        "• Special hands = special scores",
        "",
        "Up next in Level 4: Advanced scoring and special hands!"
      ],
      quiz: [
        {
          id: "q3-8-1",
          type: "multiple-choice",
          question: "An All Pungs hand scores more than a Mixed hand because:",
          options: ["It has more tiles", "It's harder to achieve", "It uses only red tiles", "It's required for winning"],
          correctAnswer: "It's harder to achieve",
          explanation: "All Pungs is harder (need many identical tiles) so it's worth more points. Rarity = value!"
        },
        {
          id: "q3-8-2",
          type: "multiple-choice",
          question: "Which tiles can form a Chow?",
          options: ["Only Dots", "Any suit tiles (Dots/Bamboo/Characters)", "Only Winds", "Any tile"],
          correctAnswer: "Any suit tiles (Dots/Bamboo/Characters)",
          explanation: "Chows need consecutive numbers, so only suit tiles work. Winds and Dragons can't form sequences."
        }
      ]
    }
  ]
};

export default Level3;
