import SystemBanner from './components/SystemBanner.jsx';

export default function App() {
  return (
    <main>
      <h1>PulseWorks-AI</h1>
      <SystemBanner
        appName="PulseWorks-AI"
        environment={import.meta.env.MODE}
        status="operational"
      />
    </main>
  );
}