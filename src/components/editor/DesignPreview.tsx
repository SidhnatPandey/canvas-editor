import React from "react";
import type { CSSProperties } from "react";
import type { CanvasElement } from "@/types/editor";
import type { DesignSuggestion } from "@/types/design";
import * as LucideIcons from "lucide-react";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";

interface DesignPreviewProps {
  suggestion: DesignSuggestion;
  onApply: () => void;
}

const CANVAS_WIDTH = 600;
const CANVAS_HEIGHT = 350;

function getElementStyle(element: CanvasElement): CSSProperties {
  return {
    position: "absolute",
    left: element.x,
    top: element.y,
    width: element.width,
    height: element.height,
    transform: `rotate(${element.rotation}deg)`,
    transformOrigin: "center",
    opacity: element.opacity,
    display: element.visible ? undefined : "none",
    boxSizing: "border-box",
  };
}

function renderElement(element: CanvasElement): React.ReactNode {
  const commonStyle = getElementStyle(element);

  switch (element.type) {
    case "text":
      return (
        <div
          key={element.id}
          style={{
            ...commonStyle,
            fontFamily: element.fontFamily,
            fontSize: element.fontSize,
            fontWeight: element.fontWeight,
            fontStyle: element.fontStyle,
            textDecoration: element.textDecoration,
            textAlign: element.textAlign,
            lineHeight: element.lineHeight,
            color: element.color,
            whiteSpace: "pre-wrap",
            overflow: "hidden",
            overflowWrap: "break-word",
          }}
        >
          {element.content}
        </div>
      );

    case "rectangle":
    case "circle":
      return (
        <div
          key={element.id}
          style={{
            ...commonStyle,
            backgroundColor: element.fill,
            border: element.strokeWidth
              ? `${element.strokeWidth}px solid ${element.stroke}`
              : "none",
            borderRadius:
              element.type === "circle" ? "50%" : element.borderRadius,
          }}
        />
      );

    case "line":
      return (
        <div
          key={element.id}
          style={{
            ...commonStyle,
            backgroundColor: element.stroke,
            height: Math.max(element.strokeWidth, 1),
            top: element.y + element.height / 2,
          }}
        />
      );

    case "image":
      return (
        <img
          key={element.id}
          src={element.src}
          alt={element.name}
          draggable={false}
          style={{
            ...commonStyle,
            objectFit: element.fit,
            display: element.visible ? "block" : "none",
          }}
        />
      );

    case "icon": {
      const IconComponent = (
        LucideIcons as unknown as Record<
          string,
          React.ComponentType<{ size?: number; color?: string }>
        >
      )[element.iconName];

      if (!IconComponent) return null;

      return (
        <div
          key={element.id}
          style={{
            ...commonStyle,
            display: element.visible ? "flex" : "none",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <IconComponent
            size={Math.min(element.width, element.height)}
            color={element.color}
          />
        </div>
      );
    }

    case "group":
      return (
        <div key={element.id} style={commonStyle}>
          {element.children.map(renderElement)}
        </div>
      );

    default:
      return null;
  }
}

export function DesignPreview({ suggestion, onApply }: DesignPreviewProps) {
  return (
    <div className="w-full space-y-3">
      {/* Read-only design preview */}
      <div
        className="relative w-full overflow-hidden rounded-md border bg-white shadow-sm"
        style={{ aspectRatio: `${CANVAS_WIDTH} / ${CANVAS_HEIGHT}` }}
      >
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{
            width: CANVAS_WIDTH,
            height: CANVAS_HEIGHT,
            transform: "scale(var(--preview-scale))",
          }}
          ref={(node) => {
            if (!node) return;

            const scale = node.parentElement
              ? node.parentElement.clientWidth / CANVAS_WIDTH
              : 1;

            node.style.setProperty("--preview-scale", String(scale));
          }}
        >
          {suggestion.elements.map(renderElement)}
        </div>
      </div>

      {/* Design information */}
      <div className="space-y-1">
        <h3 className="text-sm font-semibold">{suggestion.title}</h3>

        <p className="text-xs text-muted-foreground">
          {suggestion.description}
        </p>

        <p className="text-xs text-muted-foreground capitalize">
          {suggestion.archetype.replace(/_/g, " ")}
        </p>
      </div>

      {/* Apply design */}
      <Button onClick={onApply} className="w-full gap-2" size="sm">
        <Check className="h-4 w-4" />
        Apply Design
      </Button>
    </div>
  );
}