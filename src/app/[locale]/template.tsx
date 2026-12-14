// Every page comes in with a short fade (a template is mounted anew at each navigation, a layout is not),
// so moving around feels like an app. Only at the start: no transform is left on the page afterwards.
export default function PageTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
