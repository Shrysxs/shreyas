import { DownloadIcon, FileTextIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

import { Panel, PanelContent, PanelHeader, PanelTitle } from "./panel";

const RESUME_PATH = "/Shreyas_Borade_Resume.pdf";

export function Resume() {
  return (
    <Panel id="resume">
      <PanelHeader>
        <PanelTitle>Resume</PanelTitle>
      </PanelHeader>

      <PanelContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          One page: experience, projects, skills and hackathons.
        </p>

        <div className="flex shrink-0 gap-2">
          <Button variant="secondary" asChild>
            <a href={RESUME_PATH} target="_blank" rel="noopener">
              <FileTextIcon />
              View
            </a>
          </Button>

          <Button asChild>
            <a href={RESUME_PATH} download="Shreyas_Borade_Resume.pdf">
              <DownloadIcon />
              Download
            </a>
          </Button>
        </div>
      </PanelContent>
    </Panel>
  );
}
