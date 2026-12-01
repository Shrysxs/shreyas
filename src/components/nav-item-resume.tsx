import { FileUserIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

export const RESUME_URL = "/Shreyas_Borade_Resume.pdf";

export function NavItemResume() {
  return (
    <Button variant="outline" size="icon" asChild>
      <a href={RESUME_URL} target="_blank" rel="noopener" title="Resume">
        <FileUserIcon />
        <span className="sr-only">Resume</span>
      </a>
    </Button>
  );
}
