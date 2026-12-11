// Level 5: Advanced Hands & Limit Hands
// Learn rare and valuable hand patterns

import {Lesson, QuizQuestion, Level} from './level1';

export const Level5: Level = {
  id: 5,
  title: "Advanced Hands & Limit Hands",
  description: "Master rare and valuable hand patterns worth maximum points",
  recommendedAction: "Aim for the high-value hands that score limit points.",
  unlockRequirement: "Complete Level 4",
  lessons: [
    // LESSON 1: Introduction to Limit Hands
    {
      id: "5-1",
      title: "What are Limit Hands?",
      subtitle: "How rare hand patterns reach the scoring limit",
      content: [
        "In this Hong Kong Mahjong ruleset, a limit hand reaches the maximum base payment of 8,192 points.",
        "You can reach it with a named pattern or a total of at least 10 faan. A limit hand wins this hand, and the match can continue.",
        "",
        "But knowing them matters because:",
        "• You might accidentally be one tile away",
        "• You'll recognize when opponents are building one",
        "• They're fun to dream about!",
        "",
        "Let's explore the most famous limit hands..."
      ],
      quiz: [
        {
          id: "q5-1-1",
          type: "multiple-choice",
          question: "Why learn limit hands if they're so rare?",
          options: ["To win every game", "To recognize near-misses and opponent threats", "They're required for basic play", "They make the game longer"],
          correctAnswer: "To recognize near-misses and opponent threats",
          explanation: "Knowing limit hands helps you spot when you're close or when an opponent might be building one. Knowledge is power!"
        }
      ]
    },

    // LESSON 2: All Honors (字一色)
    {
      id: "5-2",
      title: "All Honors (字一色)",
      subtitle: "Build a hand with winds and dragons and see how to count a kong",
      content: [
        "Every tile in All Honors must be a wind or a dragon.",
        "",
        "Standard shape:",
        "• 4 Pungs/Kongs of Winds/Dragons",
        "• 1 Pair of Winds/Dragons",
        "• NO suit tiles at all",
        "",
        "Seven Pairs also qualifies for All Honors. Collect a pair of each of the four winds and three dragons.",
        "",
        "Example hand:",
        "• Pung of East Winds",
        "• Pung of South Winds",
        "• Kong of Red Dragons",
        "• Pung of White Dragons",
        "• Pair of Green Dragons",
        "",
        "The kong in this example is one set, so the finished hand contains 15 tiles.",
        "If you see someone collecting honor tiles like crazy... watch out!"
      ],
      tiles: ["wind-east", "wind-east", "wind-east", "wind-south", "wind-south", "wind-south", "dragon-red", "dragon-red", "dragon-red", "dragon-red", "dragon-white", "dragon-white", "dragon-white", "dragon-green", "dragon-green"],
      quiz: [
        {
          id: "q5-2-1",
          type: "multiple-choice",
          question: "Can an All Honors hand contain a 5-Dot tile?",
          options: ["Yes, one is allowed", "No, only Winds and Dragons", "Yes, if it's the pair", "Only in Chinese rules"],
          correctAnswer: "No, only Winds and Dragons",
          explanation: "All Honors means ALL tiles are honors. Zero suit tiles allowed. It's what makes it so rare!"
        }
      ]
    },

    // LESSON 3: All Terminals (清老頭)
    {
      id: "5-3",
      title: "All Terminals (清老頭)",
      subtitle: "Which tiles qualify for the All Terminals limit hand in Hong Kong Mahjong?",
      content: [
        "Each tile must be a 1 or 9 of a suit.",
        "",
        "A wind or dragon would break this pattern. A hand with terminals and honors can earn other bonuses, but it cannot score All Terminals here.",
        "",
        "Example (Pure):",
        "• Pung of 1-Dots",
        "• Pung of 9-Dots",
        "• Pung of 1-Bamboo",
        "• Kong of 9-Characters",
        "• Pair of 9-Bamboo",
        "",
        "This hand is very hard because:",
        "• Only 6 tile types exist (1s and 9s of 3 suits)",
        "• You need multiple copies of each",
        "• Everyone wants terminal tiles!"
      ],
      tiles: ["dot-1", "dot-1", "dot-1", "dot-9", "dot-9", "dot-9", "bamboo-1", "bamboo-1", "bamboo-1", "character-9", "character-9", "character-9", "character-9", "bamboo-9", "bamboo-9"],
      quiz: [
        {
          id: "q5-3-1",
          type: "multiple-choice",
          question: "Which tiles can be in an All Terminals hand?",
          options: ["Any 1s, 9s, and honors", "Which tiles qualify for the All Terminals limit hand in Hong Kong Mahjong? (no honors)", "Any terminals and winds", "Only 1s, 5s, and 9s"],
          correctAnswer: "Which tiles qualify for the All Terminals limit hand in Hong Kong Mahjong? (no honors)",
          explanation: "Only suited 1s and 9s qualify. An honor tile rules out the All Terminals limit hand."
        }
      ]
    },

    // LESSON 4: Nine Gates (九蓮宝燈)
    {
      id: "5-4",
      title: "Nine Gates (九蓮宝燈)",
      subtitle: "How to recognize the nine-sided wait in one suit",
      content: [
        "Nine Gates needs an unexposed hand of 14 tiles in a single suit.",
        "",
        "Requirements (ALL in ONE suit):",
        "• 1-1-1 of the suit",
        "• 9-9-9 of the suit",
        "• 2-3-4-5-6-7-8 (every middle number once)",
        "• Plus ONE MORE of any tile in that suit",
        "",
        "This creates a 'gate' where ANY tile in that suit completes the hand.",
        "",
        "Example (Dots):",
        "• 1-Dot, 1-Dot, 1-Dot",
        "• 2,3,4,5,6,7,8 of Dots (one each)",
        "• 9-Dot, 9-Dot, 9-Dot",
        "• Plus one extra (say, another 5-Dot)",
        "",
        "Before adding the extra tile, the 13-tile shape 1112345678999 waits on any number in the suit.",
        "For example, add a 5 and arrange the hand as 111, 234, 55, 678, 999. The two 5s form your pair."
      ],
      quiz: [
        {
          id: "q5-4-1",
          type: "multiple-choice",
          question: "Why is it called 'Nine Gates'?",
          options: ["You need 9 Kongs", "Any of the 9 tiles in the suit completes it", "It has 9 Pungs", "You win after 9 turns"],
          correctAnswer: "Any of the 9 tiles in the suit completes it",
          explanation: "The 'gates' are open for any tile in that suit (1-9). Whichever you draw, you can form a valid winning hand!"
        }
      ]
    },

    // LESSON 5: Thirteen Orphans (国士無双)
    {
      id: "5-5",
      title: "Thirteen Orphans (国士無双)",
      subtitle: "How to win with terminals and honors instead of sets",
      content: [
        "Thirteen Orphans includes all 13 different terminals and honors plus one duplicate.",
        "",
        "Requirements:",
        "• One of each terminal (1 and 9 of each suit) = 6 tiles",
        "• One of each Wind (East, South, West, North) = 4 tiles",
        "• One of each Dragon (Red, Green, White) = 3 tiles",
        "• One extra copy of any of those 13 tiles to make a pair",
        "",
        "That's 13 unique tiles + 1 duplicate = 14 tiles.",
        "",
        "Example:",
        "• 1-Dot, 9-Dot",
        "• 1-Bamboo, 9-Bamboo",
        "• 1-Char, 9-Char",
        "• East, South, West, North",
        "• Red, Green, White",
        "• PLUS another White Dragon (the pair)",
        "",
        "With one of each of the 13 tiles, any duplicate completes the hand. If you already have a pair, you need the missing terminal or honor."
      ],
      tiles: ["dot-1", "dot-9", "bamboo-1", "bamboo-9", "character-1", "character-9", "wind-east", "wind-south", "wind-west", "wind-north", "dragon-red", "dragon-green", "dragon-white", "dragon-white"],
      quiz: [
        {
          id: "q5-5-1",
          type: "multiple-choice",
          question: "How many unique tile types are in Thirteen Orphans?",
          options: ["12", "13", "14", "16"],
          correctAnswer: "13",
          explanation: "13 unique tiles (6 terminals + 4 winds + 3 dragons) plus ONE duplicate makes 14 total tiles."
        }
      ]
    },

    // LESSON 6: Four Concealed Pungs (四暗刻)
    {
      id: "5-6",
      title: "Four Concealed Pungs (四暗刻)",
      subtitle: "When can you win Four Concealed Pungs using another player’s discard?",
      content: [
        "A discard can complete the pair if your four pungs are already concealed.",
        "",
        "Requirements:",
        "• 4 Pungs + 1 Pair",
        "• ALL 4 Pungs must be 'concealed' (self-drawn)",
        "• No Pung can be claimed from another player's discard",
        "",
        "The pair can be completed on a discard, but the 4 Pungs must be self-drawn.",
        "",
        "Why is this hard?",
        "• You need to draw 3 copies of 4 different tiles yourself",
        "• You can't rely on claiming discards",
        "• Pure luck + patience required",
        "",
        "If a discard completes your fourth pung, that pung no longer qualifies as concealed for this limit hand."
      ],
      quiz: [
        {
          id: "q5-6-1",
          type: "multiple-choice",
          question: "What makes a Pung 'concealed'?",
          options: ["It's face-down", "You drew all 3 tiles yourself", "It's made of honor tiles", "It's hidden from opponents"],
          correctAnswer: "You drew all 3 tiles yourself",
          explanation: "A concealed Pung means you didn't claim any tile from another player's discard. All 3 were self-drawn from the wall."
        }
      ]
    },

    // LESSON 7: Big Three Dragons (大三元)
    {
      id: "5-7",
      title: "Big Three Dragons (大三元)",
      subtitle: "Learn which sets of red, green and white dragons make a limit hand",
      content: [
        "Big Three Dragons requires a pung or kong of each dragon.",
        "",
        "Requirements:",
        "• Pung of Red Dragons",
        "• Pung of Green Dragons",
        "• Pung of White Dragons",
        "• Plus 1 set and 1 pair of anything",
        "",
        "Example hand:",
        "• Pung of Red Dragons",
        "• Pung of Green Dragons",
        "• Pung of White Dragons",
        "• Chow: 2-3-4 of Dots",
        "• Pair of 8-Bamboo",
        "",
        "You can claim discards to complete the dragon sets. A kong also counts in place of any of the three pungs.",
        "",
        "Pro tip: If you have 2 pairs of dragons early, consider going for this!"
      ],
      tiles: ["dragon-red", "dragon-red", "dragon-red", "dragon-green", "dragon-green", "dragon-green", "dragon-white", "dragon-white", "dragon-white", "dot-2", "dot-3", "dot-4", "bamboo-8", "bamboo-8"],
      quiz: [
        {
          id: "q5-7-1",
          type: "multiple-choice",
          question: "Which dragon sets qualify for Big Three Dragons?",
          options: ["Three pairs", "Any two dragon pungs", "A pung or kong of each dragon", "Three different dragons together"],
          correctAnswer: "A pung or kong of each dragon",
          explanation: "Red, Green and White each need a set of three or four identical tiles."
        }
      ]
    },

    // LESSON 8: Summary & Recognition
    {
      id: "5-8",
      title: "Mahjong Limit Hands Quiz",
      subtitle: "Practice recognizing All Honors, Nine Gates, Thirteen Orphans and Big Three Dragons",
      content: [
        "🎉 You now know the most famous limit hands!",
        "",
        "Quick Reference:",
        "• All Honors — Only Winds/Dragons",
        "• All Terminals — Only suited 1s and 9s",
        "• Nine Gates — One suit, specific 1-9 pattern",
        "• Thirteen Orphans — Every terminal and honor plus one duplicate",
        "• Four Concealed Pungs — Self-drawn Pungs only",
        "• Big Three Dragons — Pungs of all 3 Dragons",
        "",
        "Key Takeaways:",
        "• Limit hands are rare but worth knowing",
        "• Watch for opponents collecting unusual tiles",
        "• You can claim a discard to build Big Three Dragons",
        "• Thirteen Orphans is the most famous",
        "",
        "Up next in Level 6: Strategy and gameplay!"
      ],
      quiz: [
        {
          id: "q5-8-1",
          type: "multiple-choice",
          question: "Which limit hand requires one set of each dragon?",
          options: ["Thirteen Orphans", "Nine Gates", "Big Three Dragons", "Four Concealed Pungs"],
          correctAnswer: "Big Three Dragons",
          explanation: "Big Three Dragons needs a pung or kong of Red, Green and White Dragons."
        },
        {
          id: "q5-8-2",
          type: "multiple-choice",
          question: "How many tiles are in a Thirteen Orphans hand?",
          options: ["13", "14", "16", "12"],
          correctAnswer: "14",
          explanation: "13 unique tiles + 1 duplicate = 14 tiles total. The pair is a duplicate of one of the 13 unique types."
        }
      ]
    }
  ]
};

export default Level5;
