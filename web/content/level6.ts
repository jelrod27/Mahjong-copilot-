// Level 6: Strategy & Gameplay
// Learn tactical thinking and decision-making

import {Lesson, QuizQuestion, Level} from './level1';

export const Level6: Level = {
  id: 6,
  title: "Strategy & Gameplay",
  description: "Master tactical thinking, tile efficiency, and defensive play",
  recommendedAction: "Strategy, defense, and reading the table — your final lap.",
  unlockRequirement: "Complete Level 5",
  lessons: [
    // LESSON 1: Opening Strategy
    {
      id: "6-1",
      title: "How to Read Your Opening Hand",
      subtitle: "Learn when to keep pairs or connected tiles and what to discard",
      content: [
        "Your first 13 tiles determine your strategy.",
        "",
        "TILE PRIORITY (General Rules):",
        "",
        "🟢 KEEP:",
        "• Pairs of dragons or scoring winds that could become valuable pungs",
        "• Terminal tiles (1s and 9s) that already connect to neighbors",
        "• Connected sequences (4-5-6, 6-7-8)",
        "• Pairs (potential sets or your final pair)",
        "",
        "🔴 DISCARD:",
        "• Isolated terminals or honors that do not fit your plan",
        "• Extra copies beyond what you need",
        "• Tiles that don't connect to anything",
        "",
        "Example opening hand:",
        "• 3-4-5 of Dots (keep! Good Chow)",
        "• 7 of Bamboo (discard — isolated)",
        "• Two Red Dragons (keep! Potential Pung)",
        "• 2-3 of Characters (keep — close to Chow)",
        "",
        "Goal: Get to 'one tile away' from multiple sets."
      ],
      quiz: [
        {
          id: "q6-1-1",
          type: "multiple-choice",
          question: "You have a lone 6-Bamboo with no other Bamboo tiles. What should you do?",
          options: ["Keep it — it's a lucky number", "Discard it — it's isolated", "Wait for 5 and 7", "Keep it for the pair"],
          correctAnswer: "Discard it — it's isolated",
          explanation: "A lone 6 still needs two tiles to make a chow. For example, you could use 4 and 5, 5 and 7, or 7 and 8. Prefer tiles that already connect."
        }
      ]
    },

    // LESSON 2: Tile Efficiency
    {
      id: "6-2",
      title: "Tile Efficiency",
      subtitle: "Compare how many draws can improve a pair, a run or an isolated tile",
      content: [
        "Tile efficiency = how many tiles can complete your hand.",
        "",
        "EFFICIENT SHAPES (keep these):",
        "",
        "1. Pairs",
        "• Add one more matching tile to make a pung",
        "• At most two matching copies remain. Check discards and exposed sets.",
        "",
        "2. Two-sided waits",
        "• 4-5 can become 3-4-5 OR 4-5-6",
        "• Two possible completions",
        "",
        "3. Closed waits",
        "• A 4 and 6 of the same suit need a 5 to make a chow",
        "• At most four copies of that 5 remain",
        "",
        "INEFFICIENT SHAPES (avoid):",
        "",
        "1. Lone terminals without pair",
        "• 1-Dot alone needs TWO more 1-Dots",
        "• Or 1-2-3, but you don't have 2-3",
        "",
        "2. Isolated honors without pair",
        "• Can't form Chow, need exact match",
        "",
        "Efficiency rule: More completion options = better."
      ],
      quiz: [
        {
          id: "q6-2-1",
          type: "multiple-choice",
          question: "Which shape has more ways to complete a set if no other copies are visible?",
          options: ["4-5 (two ways to complete)", "1-1 (one way, but easier)", "They're equal", "Depends on the suit"],
          correctAnswer: "4-5 (two ways to complete)",
          explanation: "4-5 can become 3-4-5 OR 4-5-6. 1-1 needs exactly one more 1. Two options beats one!"
        }
      ]
    },

    // LESSON 3: Reading the Board
    {
      id: "6-3",
      title: "Reading the Board",
      subtitle: "Read discard patterns for clues about which suits opponents may be keeping",
      content: [
        "Every discard is information. Learn to read it.",
        "",
        "WHAT OPPONENTS DISCARD MEANS:",
        "",
        "Early discards of honors:",
        "• They don't want All Honors",
        "• Those dragons might be safe later",
        "",
        "Discarding 5s, 6s early:",
        "• They might be going for All Terminals",
        "• Or they have a specific plan",
        "",
        "Holding onto terminals:",
        "• They might be building All Terminals",
        "• Or need them for a mixed hand",
        "• BE CAREFUL discarding terminals",
        "",
        "Holding honors but discarding suits:",
        "• Possible All Honors hand!",
        "• Don't discard honors to them",
        "",
        "Multiple discards from same suit:",
        "• They're not collecting that suit",
        "• That suit is 'safe' to discard",
        "",
        "Watch patterns. Information wins games."
      ],
      quiz: [
        {
          id: "q6-3-1",
          type: "multiple-choice",
          question: "An opponent discards three honor tiles early. What does this suggest?",
          options: ["They're building All Honors", "They're NOT building All Honors", "They have bad luck", "They don't know the rules"],
          correctAnswer: "They're NOT building All Honors",
          explanation: "Discarding honors early usually means they don't want them. All Honors requires ALL honors — discarding them is a strong signal."
        }
      ]
    },

    // LESSON 4: Defensive Play
    {
      id: "6-4",
      title: "Defensive Play",
      subtitle: "How to weigh the risk of dealing into another player’s hand",
      content: [
        "Consider defense when you see several exposed sets.",
        "",
        "DEALING IN = THE WORST SEAT AT THE TABLE",
        "• You pay double the base — the other two each pay single",
        "• So you carry the largest single share, not the whole hand",
        "• On a limit hand that doubled share is brutal",
        "",
        "DEFENSIVE PRIORITIES:",
        "",
        "1. Signs an opponent may be in tenpai (one tile from winning):",
        "• 3 or more exposed melds — they need very little to finish",
        "• They've stopped discarding tiles from one suit entirely",
        "• The wall is getting low and they're still discarding calmly",
        "• DISCARD SAFE TILES ONLY once you spot these signs",
        "• Break up your hand if needed",
        "• Living to fight another round > winning this one",
        "",
        "2. How to compare risk:",
        "• Count visible copies of honor tiles before discarding one.",
        "• Terminals fit fewer chows than middle tiles.",
        "• Consider which suits other players appear to be collecting.",
        "• A previous discard is no guarantee of safety. Players can change their waits.",
        "",
        "3. Dangerous tiles:",
        "• Honors they haven't discarded",
        "• Tiles in suits they're collecting",
        "• 5s, 6s, 7s (middle tiles everyone wants)",
        "",
        "Use the current board to choose a lower-risk discard."
      ],
      quiz: [
        {
          id: "q6-4-1",
          type: "multiple-choice",
          question: "An opponent has 3 exposed melds and you have a potentially dangerous tile. What do you do?",
          options: ["Discard it — maybe they don't need it", "Keep it and hope for better", "Break your hand to discard a safer tile", "Expose your own meld to race them"],
          correctAnswer: "Break your hand to discard a safer tile",
          explanation: "3+ exposed melds is a strong signal they're close to winning (tenpai). Dealing in makes you the highest individual payer — you pay 2x the base while the other two opponents each pay 1x. Break your hand, play safe, survive to next round."
        }
      ]
    },

    // LESSON 5: When to Push, When to Fold
    {
      id: "6-5",
      title: "Push or Fold?",
      subtitle: "How to decide whether to push for a win or switch to defense",
      content: [
        "Compare your distance from a win with the risk of each discard.",
        "",
        "🟢 PUSH (go for win) when:",
        "• You're one tile from winning (tenpai)",
        "• Your hand is valuable (multiple Pungs, honors)",
        "• No one else looks close to winning",
        "• You have safe discards available",
        "",
        "🔴 FOLD (play safe) when:",
        "• An opponent shows signs of tenpai (3+ exposed melds, or a suit",
        "  they've stopped touching entirely)",
        "• Your hand is far from complete",
        "• Your hand isn't valuable (not worth risk)",
        "• You have dangerous tiles and no safe ones",
        "",
        "THE MATH:",
        "• You deal in: you pay double the base (the other two pay single each)",
        "• Someone else deals in: you pay single — half what the dealer-in pays",
        "• They self-draw: everyone pays double, so nobody is spared",
        "• If you're not close to winning: Why risk dealing in?",
        "",
        "PRO TIP: At 7+ tiles from winning, strongly consider folding if anyone is close. At 1-2 tiles, push if you can do it safely."
      ],
      quiz: [
        {
          id: "q6-5-1",
          type: "multiple-choice",
          question: "You have a bad hand and an opponent has 3 exposed melds. What's the right play?",
          options: ["Push anyway — luck favors the bold", "Fold — break your hand and play safe", "Expose your own meld to scare them", "Discard the most dangerous tile"],
          correctAnswer: "Fold — break your hand and play safe",
          explanation: "With a bad hand, you won't win anyway. Don't deal in and pay the doubled share. Survive, minimize loss."
        }
      ]
    },

    // LESSON 6: Choosing Discards Near the End of a Hand
    {
      id: "6-6",
      title: "Choosing Discards Near the End of a Hand",
      subtitle: "How to balance defensive play and winning chances when the wall runs low",
      content: [
        "When the wall runs low, everything changes.",
        "",
        "WALL COUNT STRATEGY:",
        "",
        "Tiles remaining: 15+",
        "• Normal play, plenty of time",
        "",
        "Tiles remaining: 10-15",
        "• Start watching opponents closely",
        "• Consider defensive plays",
        "• If you're close, push now",
        "",
        "Tiles remaining: 5-10",
        "• URGENT mode",
        "• If you're one away, push hard",
        "• If you're far, play VERY safe",
        "• Tiles are running out!",
        "",
        "Tiles remaining: <5",
        "• EXHAUSTIVE DRAW likely",
        "• If you have ready hand: Keep it for draw bonus",
        "• If you don't: Don't deal in, survive to draw",
        "",
        "END GAME DISCARDS:",
        "• Assume everyone is close to winning",
        "• Every discard is dangerous",
        "• Check visible copies before repeating a previous discard",
        "",
        "Time pressure changes everything."
      ],
      quiz: [
        {
          id: "q6-6-1",
          type: "multiple-choice",
          question: "Only 6 tiles left in the wall. You have a ready hand. Someone discards your winning tile. What do you do?",
          options: ["Don't claim it — wait for draw bonus", "Claim it and win immediately", "Pass and hope for self-draw", "Depends on hand value"],
          correctAnswer: "Claim it and win immediately",
          explanation: "With only 6 tiles left, waiting is risky. Take the win now rather than gambling on a self-draw that might not come."
        }
      ]
    },

    // LESSON 7: Common Beginner Mistakes
    {
      id: "6-7",
      title: "Common Mahjong Mistakes for Beginners",
      subtitle: "Which tiles to keep and when to wait",
      content: [
        "Learn from others' mistakes.",
        "",
        "MISTAKE 1: Collecting everything",
        "• Trying to build 5 different sets at once",
        "• Hand becomes unfocused mess",
        "• FIX: Pick 2-3 directions, commit",
        "",
        "MISTAKE 2: Holding dangerous tiles too long",
        "• 'Maybe I'll use this 5-Dot later'",
        "• Discard it late → deal into someone's win",
        "• FIX: If it's dangerous and not helping you, discard early",
        "",
        "MISTAKE 3: Ignoring defense",
        "• Always pushing for win",
        "• Deal into limit hands repeatedly",
        "• FIX: Sometimes surviving > winning",
        "",
        "MISTAKE 4: Claiming everything",
        "• Calling Pung/Chow on every opportunity",
        "• Reveals your hand, limits flexibility",
        "• FIX: Sometimes keep hand concealed",
        "",
        "MISTAKE 5: Forgetting the pair",
        "• Build 4 sets, no pair",
        "• Can't win without that pair!",
        "• FIX: Secure your pair early",
        "",
        "Avoid these, you'll be ahead of 80% of beginners."
      ],
      quiz: [
        {
          id: "q6-7-1",
          type: "multiple-choice",
          question: "You have 4 sets built but no pair. What's your status?",
          options: ["Ready to win", "One tile from winning", "Cannot win yet", "Have a limit hand"],
          correctAnswer: "Cannot win yet",
          explanation: "You MUST have a pair (2 identical tiles) to win. 4 sets + 0 pair = not a winning hand. You need to complete that pair!"
        }
      ]
    },

    // LESSON 8: Putting It All Together
    {
      id: "6-8",
      title: "Mahjong Strategy Quiz",
      subtitle: "Practice balancing speed, defense and risk",
      content: [
        "In Level 7 you can follow a complete hand, from the opening deal to the win.",
        "",
        "You now know:",
        "• All 144 tiles (Level 1)",
        "• How to build sets (Level 2)",
        "• Winning hand patterns (Level 3)",
        "• Scoring fundamentals (Level 4)",
        "• Limit hands (Level 5)",
        "• Strategy and tactics (Level 6)",
        "",
        "NEXT STEPS:",
        "",
        "1. PRACTICE MODE",
        "• Play against AI in the app",
        "• Apply what you've learned",
        "• Make mistakes and learn",
        "",
        "2. PLAY WITH FRIENDS",
        "• Teach them using this app",
        "• Start with Level 1-3 concepts",
        "• Play casually, have fun",
        "",
        "3. JOIN A GROUP",
        "• Find local mahjong meetups",
        "• Online mahjong communities",
        "• Learn from experienced players",
        "",
        "REMEMBER:",
        "• Everyone deals in sometimes",
        "• Luck matters, but skill wins long-term",
        "• Have fun first, winning second",
        "• Keep learning!",
        "",
        "Good luck at the tables! 🀄"
      ],
      quiz: [
        {
          id: "q6-8-1",
          type: "multiple-choice",
          question: "What's the most important skill in mahjong?",
          options: ["Memorizing all limit hands", "Tile efficiency and defensive awareness", "Winning every hand", "Never dealing in"],
          correctAnswer: "Tile efficiency and defensive awareness",
          explanation: "Knowing when to push and when to fold, plus building efficient hands, wins more games than memorizing rare patterns."
        }
      ]
    }
  ]
};

export default Level6;
