export default function TranscriptViewer({ transcript }: { transcript: string | null }) {
  if (!transcript) {
    return <p style={{ color: "#888" }}>No transcript available yet.</p>;
  }
  return <pre className="transcript">{transcript}</pre>;
}
