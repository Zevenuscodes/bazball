import { useEffect, useRef, useState } from "react";
import { mockMatches, mockPredictions } from "../mockdata/mockLive.js";

const DEFAULT_WS = "ws://10.80.8.8:8080";

export const useLiveFeed = () => {
  const [matches, setMatches] = useState(mockMatches);
  const [prediction, setPrediction] = useState(mockPredictions);
  const [connected, setConnected] = useState(false);
  const wsRef = useRef(null);

  useEffect(() => {
    const url = import.meta.env.VITE_WS_URL;
    const ws = new WebSocket(url);
    wsRef.current = ws;
    console.log("Connecting to WS at", url);
    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onerror = () => setConnected(false);

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === "snapshot") {
          setMatches(payload.matches || []);
          if (payload.prediction) {
            setPrediction(payload.prediction);
          }
        }
        if (payload.type === "update") {
          if (payload.match) {
            setMatches((prev) => {
              const next = prev.filter((m) => m.matchId !== payload.match.matchId);
              return [payload.match, ...next];
            });
          }
          if (payload.prediction) {
            setPrediction(payload.prediction);
          }
        }
      } catch (error) {
        console.error("WS parse error", error);
      }
    };

    return () => {
      ws.close();
    };
  }, []);

  return { matches, prediction, connected };
};
