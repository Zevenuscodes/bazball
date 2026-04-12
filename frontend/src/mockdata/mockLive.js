export const mockMatches = [
  {
    matchId: "INDvAUS-001",
    venue: "Wankhede Stadium",
    status: "LIVE",
    batting: "IND",
    teams: {
      home: { code: "IND", name: "India" },
      away: { code: "AUS", name: "Australia" }
    },
    score: {
      runs: 142,
      wickets: 3,
      overs: 15.2,
      runRate: 9.28,
      reqRate: 8.6
    },
    momentum: 72,
    winProb: 61,
    lastOvers: "1 4 6 2 1 0",
    phase: {
      powerplay: 58,
      middle: 64,
      death: 0
    }
  },
  {
    matchId: "ENGvSA-014",
    venue: "Lord's",
    status: "LIVE",
    batting: "SA",
    teams: {
      home: { code: "ENG", name: "England" },
      away: { code: "SA", name: "South Africa" }
    },
    score: {
      runs: 96,
      wickets: 2,
      overs: 12.4,
      runRate: 7.57,
      reqRate: 7.9
    },
    momentum: 58,
    winProb: 48,
    lastOvers: "2 2 1 4 0 6",
    phase: {
      powerplay: 52,
      middle: 57,
      death: 0
    }
  }
];

export const mockPredictions = {
  matchId: "INDvAUS-001",
  wicketProbability: 18,
  expectedRuns: 1.6,
  batterSurvival: 82,
  riskLevel: 36,
  dangerSpike: false,
  balls: [
    { ball: "15.1", outcome: "1", runs: 1, wicket: false },
    { ball: "15.2", outcome: "2", runs: 2, wicket: false },
    { ball: "15.3", outcome: "6", runs: 6, wicket: false },
    { ball: "15.4", outcome: "0", runs: 0, wicket: false },
    { ball: "15.5", outcome: "W", runs: 0, wicket: true },
    { ball: "15.6", outcome: "4", runs: 4, wicket: false }
  ]
};

export const mockAnalytics = {
  player: "Virat Kohli",
  opponent: "Australia",
  ground: "Wankhede",
  stats: [
    { label: "Avg vs Team", value: 49.2 },
    { label: "Avg at Ground", value: 54.6 },
    { label: "Strike Rate", value: 134.1 },
    { label: "Boundary %", value: 61.7 }
  ],
  radar: [
    { metric: "Powerplay", value: 78 },
    { metric: "Middle", value: 72 },
    { metric: "Death", value: 64 },
    { metric: "Spin", value: 70 },
    { metric: "Pace", value: 82 }
  ],
  trend: [
    { match: "M1", runs: 42 },
    { match: "M2", runs: 78 },
    { match: "M3", runs: 24 },
    { match: "M4", runs: 63 },
    { match: "M5", runs: 91 }
  ],
  dismissal: [
    { type: "Caught", value: 38 },
    { type: "Bowled", value: 22 },
    { type: "LBW", value: 18 },
    { type: "Run Out", value: 12 },
    { type: "Other", value: 10 }
  ],
  comparison: [
    { metric: "Avg", a: 49.2, b: 46.1 },
    { metric: "SR", a: 134.1, b: 129.4 },
    { metric: "4s", a: 62, b: 58 },
    { metric: "6s", a: 28, b: 24 }
  ]
};

export const mockEngine = {
  services: [
    { name: "Ingestor", status: "Online" },
    { name: "Analytics Worker", status: "Online" },
    { name: "Prediction Worker", status: "Online" }
  ],
  throughput: [
    { label: "Events/sec", value: 1240 },
    { label: "Latency (ms)", value: 210 },
    { label: "Active Matches", value: 12 }
  ],
  topics: [
    { name: "RAW_SCORES", rate: "540 msg/s" },
    { name: "LIVE_ANALYTICS", rate: "220 msg/s" },
    { name: "PREDICTIONS_STREAM", rate: "140 msg/s" }
  ]
};
