// Remonté à chaque navigation : la nouvelle page joue son entrée (.page-entre)
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-entre">{children}</div>;
}
