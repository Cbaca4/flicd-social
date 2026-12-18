// @vitest-environment jsdom

import React from "react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderAccount } from '../../../tests/security/renderAccount.jsx';
const render = (ui, options) => renderAccount(ui, 'me', options);
import { Viewer } from "./Home.jsx";
vi.mock("./mediaSessionApi.js", () => ({ createOnceMediaSession: (dumpId) => ({
  claim: async () => ({ status: "claimed", dump_id: dumpId, claim_id: "10000000-0000-4000-8000-000000000001", items: [{ id: "photo-1", note: "private moment" }] }),
  loadFrames: async () => ["blob:private-frame"], close: async () => {},
}) }));

vi.mock("./mediaUrl.js", () => ({
  getDumpItemMediaUrl: (imagePath) => imagePath ? `https://cdn.example.com/${imagePath}` : null,
  PRIVATE_DUMP_MEDIA_BUCKET: "flicd-dump-private",
  resolveDumpItemMediaUrl: vi.fn(async (item) => item.imagePath ? `https://cdn.example.com/${item.imagePath}` : null),
}));

describe("Viewer", () => {
  afterEach(() => cleanup());
  it("renders its context even when no viewed callback is provided", () => {
    const post = {
      id: 1,
      author: "maren_",
      mood: "golden hour",
      mode: "24h",
      postedMinutesAgo: 45,
      likes: 12,
      liked: false,
      items: [{ note: "rooftop, 7pm" }],
      comments: [],
    };

    render(
      <Viewer
        post={post}
        onClose={() => {}}
        onLike={() => {}}
        onComment={() => {}}
        onKeep={() => {}}
      />
    );

    expect(screen.getByText("rooftop, 7pm")).toBeTruthy();
    expect(screen.getByRole("button", { name: /keep/i })).toBeTruthy();
  });

  it("reveals a view-once photo and records the view", async () => {
    const onMarkViewed = vi.fn().mockResolvedValue(true);
    const post = {
      id: "once-1",
      author: "maren_",
      mood: "golden hour",
      mode: "once",
      postedMinutesAgo: 1,
      likes: 0,
      liked: false,
      viewed: false,
      items: [{ note: "private moment", imagePath: "user-1/private.jpg" }],
      comments: [],
    };

    render(
      <Viewer
        post={post}
        onClose={() => {}}
        onLike={() => {}}
        onComment={() => {}}
        onKeep={() => {}}
        onMarkViewed={onMarkViewed}
      />,
    );

    expect(screen.getByRole("button", { name: "Tap to view once" })).toBeInTheDocument();
    screen.getByRole("button", { name: "Tap to view once" }).click();

    await waitFor(() => expect(onMarkViewed).toHaveBeenCalledWith("once-1", expect.objectContaining({ status: "claimed" })));
    expect(screen.getByRole("img", { name: /private moment/i })).toHaveAttribute(
      "src",
      "blob:private-frame",
    );
  });

  it("renders stored media when a dump item has an image path", () => {
    const post = {
      id: 2,
      author: "maren_",
      mood: "golden hour",
      mode: "24h",
      postedMinutesAgo: 10,
      likes: 4,
      liked: false,
      items: [{
        note: "rooftop",
        imagePath: "user-1/rooftop.jpg",
      }],
      comments: [],
    };

    render(
      <Viewer
        post={post}
        onClose={() => {}}
        onLike={() => {}}
        onComment={() => {}}
        onKeep={() => {}}
      />
    );

    const image = screen.getByRole("img", { name: /rooftop/i });

expect(image.getAttribute("src")).toBe(
  "https://cdn.example.com/user-1/rooftop.jpg"
);
  });

  it("switches to the next photo with a horizontal swipe", () => {
    const swipePost = {
      id: "swipe-1",
      author: "baco",
      mood: "late night",
      mode: "dump",
      postedMinutesAgo: 5,
      likes: 2,
      liked: false,
      comments: [],
      items: [
        { id: "frame-1", note: "first frame" },
        { id: "frame-2", note: "second frame" },
      ],
    };

    render(
      <Viewer
        post={swipePost}
        currentUserId="me"
        onClose={() => {}}
        onLike={() => {}}
        onComment={() => {}}
        onKeep={() => {}}
        onMarkViewed={() => {}}
      />
    );

    const viewport = screen.getByRole("group", { name: "Photo viewer" });

    fireEvent.pointerDown(viewport, { pointerId: 1, clientX: 300, clientY: 200, button: 0, isPrimary: true });
    fireEvent.pointerMove(viewport, { pointerId: 1, clientX: 100, clientY: 204, isPrimary: true });
    fireEvent.pointerUp(viewport, { pointerId: 1, clientX: 100, clientY: 204, isPrimary: true });

    expect(screen.getByText("2/2")).toBeInTheDocument();
  });

  it("keeps comments hidden until the Comments action is requested", () => {
    const manyCommentsPost = {
      id: "comments-2",
      author: "baco",
      mood: "late night",
      mode: "dump",
      postedMinutesAgo: 5,
      likes: 2,
      liked: false,
      comments: [
        { id: "comment-a", user_id: "friend-a", from: "mia", text: "first comment" },
        { id: "comment-b", user_id: "friend-b", from: "alex", text: "second comment" },
      ],
      items: [{ id: "frame-1", note: "one frame" }],
    };

    render(
      <Viewer
        post={manyCommentsPost}
        currentUserId="me"
        onClose={() => {}}
        onLike={() => {}}
        onComment={() => {}}
        onKeep={() => {}}
        onMarkViewed={() => {}}
      />
    );

    expect(screen.getByRole("button", { name: "Comments" })).toBeInTheDocument();
    expect(screen.queryByText("first comment")).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Add a comment")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Comments" }));

    expect(screen.getByText("first comment")).toBeInTheDocument();
    expect(screen.getByText("second comment")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Add a comment")).toBeInTheDocument();
  });

  it("renders the viewer as independent media, scrim, controls, and comment layers", () => {
    const layeredPost = {
      id: "layered-1",
      author: "baco",
      mood: "late night",
      mode: "24h",
      allowOthersToKeep: true,
      postedMinutesAgo: 2,
      likes: 9,
      liked: false,
      comments: [{ id: "comment-1", user_id: "friend", from: "mia", text: "hi" }],
      items: [
        { id: "frame-1", note: "first frame" },
        { id: "frame-2", note: "second frame" },
        { id: "frame-3", note: "third frame" },
      ],
    };

    const { container } = render(
      <Viewer
        post={layeredPost}
        onClose={() => {}}
        onLike={() => {}}
        onComment={() => {}}
        onKeep={() => {}}
        onMarkViewed={() => {}}
      />,
    );

    expect(container.querySelector(".viewer-overlay")).toBeInTheDocument();
    expect(container.querySelector(".viewer-media-layer")).toBeInTheDocument();
    expect(container.querySelector(".viewer-scrim-layer")).toBeInTheDocument();
    expect(container.querySelector(".viewer-actions-rail")).toBeInTheDocument();
    expect(container.querySelector(".viewer-bottom-layer")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Media 1 of 3" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Comments" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Like" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Keep" })).toBeInTheDocument();
  });


});

describe("Roll Motion viewer isolation", () => {
  afterEach(() => cleanup());

  it("does not offer Motion or expose frames before a successful View Once reveal", async () => {
    const post = {
      id: "motion-once", type: "roll", rollStyle: "echo", mode: "once",
      author: "friend", authorId: "friend", postedMinutesAgo: 1, likes: 0, comments: [],
      items: [{ id: "p1", note: "private moment", imagePath: "private/p1.png" }],
    };
    const onMarkViewed = vi.fn().mockResolvedValue(true);
    const { container } = render(<Viewer post={post} currentUserId="me" onMarkViewed={onMarkViewed} />);
    expect(screen.queryByRole("button", { name: "Play motion" })).not.toBeInTheDocument();
    expect(container.querySelector('img[src="blob:private-frame"]')).toBeNull();
    expect(container.querySelector(".roll-echo-inset")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tap to view once" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Play motion" })).toBeInTheDocument());
    expect(onMarkViewed).toHaveBeenCalledTimes(1);
  });

  it("ignores Motion metadata on Dumps and old Rolls", () => {
    const base = { id: "legacy", mode: "24h", author: "friend", likes: 0, comments: [], items: [{ note: "frame", imagePath: "one.png" }] };
    const { rerender } = render(<Viewer post={{ ...base, type: "dump", rollStyle: "echo" }} />);
    expect(screen.queryByRole("button", { name: "Play motion" })).not.toBeInTheDocument();
    rerender(<Viewer post={{ ...base, type: "roll", frameCount: 24 }} />);
    expect(screen.queryByRole("button", { name: "Play motion" })).not.toBeInTheDocument();
  });
});

describe("Roll Motion playback", () => {
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it("advances loaded photos, reuses prior media for Echo, and stops when comments open", () => {
    vi.useFakeTimers();
    const post = {
      id: "echo-24h", type: "roll", rollStyle: "echo", mode: "24h", author: "friend", likes: 0, comments: [],
      items: [
        { id: "one", imagePath: "one.jpg", note: "first memory" },
        { id: "two", imagePath: "two.jpg", note: "second memory" },
        { id: "three", imagePath: "three.jpg", note: "third memory" },
      ],
    };
    const { container } = render(<Viewer post={post} currentUserId="me" />);
    for (const name of ["first memory", "second memory", "third memory"]) fireEvent.load(screen.getByRole("img", { name }));
    fireEvent.click(screen.getByRole("button", { name: "Play motion" }));
    act(() => vi.advanceTimersByTime(3200));
    expect(screen.getByRole("progressbar", { name: "Media 2 of 3" })).toBeInTheDocument();
    expect(container.querySelector(".roll-echo-inset img")).toHaveAttribute("src", "https://cdn.example.com/one.jpg");
    fireEvent.click(screen.getByRole("button", { name: /comments/i }));
    act(() => vi.advanceTimersByTime(6400));
    expect(screen.getByRole("progressbar", { name: "Media 2 of 3" })).toBeInTheDocument();
    expect(container.querySelector(".roll-echo-inset")).toBeNull();
  });
});
