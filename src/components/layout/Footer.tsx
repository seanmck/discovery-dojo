import { Target } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t bg-muted/30 px-4 py-6">
      <div className="container mx-auto flex items-center justify-between text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4" />
          <span>Discovery Dojo</span>
        </div>
        <p>Practice makes perfect discovery.</p>
      </div>
    </footer>
  );
}
