import { Logo } from "@/components/ui";

export default function LoginLayout({ children }: LayoutProps<"/login">) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-gradient-to-b from-brand-50 to-background px-4 py-12">
      <div className="mb-8">
        <Logo />
      </div>
      <div className="card w-full max-w-md">{children}</div>
    </div>
  );
}
