export default function LoadingPage() {
  return (
    <main id="main-content" className="app-main" aria-busy="true" aria-label="Memuat data ERP·SMART">
      <div className="stack-lg">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="stack-xs">
            <div className="skel" style={{ width: 280, height: 32 }} />
            <div className="skel" style={{ width: 420, height: 16, maxWidth: '90vw' }} />
          </div>
          <div className="skel" style={{ width: 150, height: 40 }} />
        </div>

        <div className="tally-strip">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="tally-cell">
              <div className="skel" style={{ width: 96, height: 12 }} />
              <div className="skel" style={{ width: 148, height: 28 }} />
              <div className="skel" style={{ width: 120, height: 12 }} />
            </div>
          ))}
        </div>

        <div className="pane-glass p-lg stack-sm">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="skel" style={{ width: '100%', height: 44 }} />
          ))}
        </div>
      </div>
    </main>
  );
}
