import React from 'react';
import { useAccountScope } from '../../app/AuthScopeContext.js';
import { captureAuthScope } from '../../app/authScope.js';
import {Heart,MessageCircle,Eye,Bookmark,Bell,Mic,Video,Music2,MapPin,Volume2,VolumeX} from 'lucide-react';
import {EmptyState} from '../../components/shared/States.jsx';
import SeasonalOverlay from '../seasonal/SeasonalOverlay.jsx';
import { getDumpItemMediaUrl, resolveDumpItemMediaUrl, PRIVATE_DUMP_MEDIA_BUCKET } from './mediaUrl.js';
import { createOnceMediaSession, createOwnerMediaSession } from './mediaSessionApi.js';
import { createVoiceCommentRecorder } from '../social/voiceCommentRecorder.js';
import { getCommentMediaUrl } from '../social/commentMediaUrl.js';
import { getCurrentUserId } from '../social/socialApi.js';
import { deleteComment, reportComment } from '../social/interactionsApi.js';
import GifPicker from '../social/GifPicker.jsx';
import VideoCommentPicker from '../social/VideoCommentPicker.jsx';
import PostMetadataOverlay from './PostMetadataOverlay.jsx';
import { getActiveAudio, playAudioUrl, setAudioMuted, stopAudio } from '../music/audioController.js';
import { distanceKm, formatDistanceKm } from './distance.js';
import '../social/CommentComposer.css';
import { getRollMotionStyle } from '../capture/rollMotion.js';
import { useRollMotion } from '../capture/useRollMotion.js';
import { RollEchoInset, RollMotionControls } from '../capture/RollMotion.jsx';

function timeLeft(post){
  if(post.mode==='once')return post.viewed?'media viewed':'view once';
  const left=Math.max(0,1440-post.postedMinutesAgo);
  return left<=0?'expired':`${Math.floor(left/60)}h ${left%60}m left`;
}

const gradients=['linear-gradient(145deg,#2f3a40,#12161b)','linear-gradient(145deg,#493221,#17120e)','linear-gradient(145deg,#293f39,#111816)','linear-gradient(145deg,#3b293d,#17121a)'];

function useDumpMediaUrl(item, enabled = true) {
  const imagePath = item?.imagePath;
  const mediaBucket = item?.mediaBucket;
  const key = JSON.stringify([imagePath, mediaBucket]);
  const [resolved, setResolved] = React.useState(null);
  React.useEffect(() => {
    if (!enabled || !imagePath || mediaBucket !== PRIVATE_DUMP_MEDIA_BUCKET || item?.imageUrl) return undefined;
    let active = true;
    resolveDumpItemMediaUrl({ imagePath, mediaBucket })
      .then((url) => { if (active) setResolved({ key, url }); })
      .catch(() => { if (active) setResolved({ key, url: null }); });
    return () => { active = false; };
  }, [enabled, imagePath, mediaBucket, item?.imageUrl, key]);
  if (!enabled) return null;
  return item?.imageUrl || (resolved?.key === key ? resolved.url : null) || getDumpItemMediaUrl(imagePath, mediaBucket);
}

function MediaFrame({ item, index, post, onUserSelect, musicMuted = false, musicPlaying = false, onToggleMusic, distanceLabel = "", blurred = false, alreadyViewed = false, onReveal, onImageError, motionStyle = "classic", motionPlaying = false, echoUrl = null, nestedEchoUrl = null, onMediaReady }) {
  const [failedUrl, setFailedUrl] = React.useState(null);
  // Never fetch view-once image bytes while the reveal overlay is showing.
  const imageUrl = useDumpMediaUrl(item, !blurred);
  const openAuthor = () => onUserSelect?.({ id: post.authorId || post.author, username: post.authorName || post.author });
  const authorLabel = post.authorName || post.author || "unknown";
  const authorIdentity = onUserSelect
    ? <button type="button" className="tag" onClick={(event) => { event.stopPropagation(); openAuthor(); }} aria-label={`Open profile @${authorLabel}`}>@{authorLabel}</button>
    : <span className="tag">@{authorLabel}</span>;

  const musicToggle = post.musicTrack ? (
    <button
      type="button"
      className="post-music-toggle"
      data-media-interactive="true"
      onClick={(event) => { event.stopPropagation(); onToggleMusic?.(); }}
      aria-label={musicMuted ? "Unmute post music" : "Mute post music"}
      aria-pressed={musicMuted}
    >
      {musicMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
    </button>
  ) : null;

  // A failed old blob must not suppress a newly authorized owner retry URL.
  if (imageUrl && imageUrl !== failedUrl) {
    return (
      <div className="post-media" style={{ background: gradients[((Number(post.id) || 0) + index) % gradients.length] }}>
        <img
          src={imageUrl}
          className={`roll-motion-photo roll-motion-${motionStyle}${motionPlaying ? " is-playing" : ""}`}
          onLoad={() => onMediaReady?.(index, imageUrl)}
          alt={item?.note || `Moment ${index + 1}`}
          onError={() => { setFailedUrl(imageUrl); onMediaReady?.(index, null); onImageError?.(); }}
          style={{
            width: "100%",
            height: "auto",
            maxHeight: "min(72dvh, 760px)",
            objectFit: "contain",
            objectPosition: "center",
            display: "block",
            filter: blurred ? "blur(22px)" : "none",
            transform: blurred ? "scale(1.08)" : "none",
          }}
        />
        {!blurred && motionStyle === "echo" && <RollEchoInset url={echoUrl} nestedUrl={nestedEchoUrl} playing={motionPlaying} />}
        <PostMetadataOverlay post={post} distanceLabel={distanceLabel} onToggleMusic={onToggleMusic} musicMuted={musicMuted} musicPlaying={musicPlaying} />
        {musicToggle}
        {blurred && (
          alreadyViewed ? (
            <div className="view-once-locked" aria-label="Already viewed once">
              <Eye size={20} />
              <strong>Already viewed once</strong>
              <span>This image stays blurred.</span>
            </div>
          ) : (
            <button
              type="button"
              className="view-once-reveal"
              data-media-interactive="true"
              onClick={(event) => { event.stopPropagation(); onReveal?.(); }}
              aria-label="Tap to view once"
            >
              <Eye size={20} />
              <strong>Tap to view once</strong>
              <span>You'll only get one look.</span>
            </button>
          )
        )}
        <div className="post-media-context">
          <span className="tag">
            {authorIdentity} · {post.mood}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="post-media post-media-placeholder" style={{ background: gradients[((Number(post.id) || 0) + index) % gradients.length] }}>
      <PostMetadataOverlay post={post} distanceLabel={distanceLabel} onToggleMusic={onToggleMusic} musicMuted={musicMuted} musicPlaying={musicPlaying} />
      {musicToggle}
      {blurred && (
        alreadyViewed ? (
          <div className="view-once-locked" aria-label="Already viewed once">
            <Eye size={20} />
            <strong>Already viewed once</strong>
            <span>This image stays blurred.</span>
          </div>
        ) : (
          <button
            type="button"
            className="view-once-reveal"
            data-media-interactive="true"
            onClick={(event) => { event.stopPropagation(); onReveal?.(); }}
            aria-label="Tap to view once"
          >
            <Eye size={20} />
            <strong>Tap to view once</strong>
            <span>You'll only get one look.</span>
          </button>
        )
      )}
      <div className="post-media-context">
        <span className="tag">
          {authorIdentity} · {post.mood}
        </span>
      </div>
    </div>
  );
}

function SwipeMediaCarousel({ post, index, onIndexChange, onUserSelect, musicMuted, musicPlaying, onToggleMusic, distanceLabel, revealedOnce, onceViewedAtOpen, onReveal, onImageError, motionAllowed = false }) {
  const [dragX, setDragX] = React.useState(0);
  const [dragging, setDragging] = React.useState(false);
  const viewportRef = React.useRef(null);
  const gestureRef = React.useRef(null);
  const style = getRollMotionStyle(post);
  const enabled = motionAllowed && style !== "classic";
  const [readyFrames, setReadyFrames] = React.useState(() => new Map());
  const onMediaReady = React.useCallback((frame, url) => {
    setReadyFrames(current => {
      if ((current.get(frame) || null) === url) return current;
      const next = new Map(current);
      if (url) next.set(frame, url); else next.delete(frame);
      return next;
    });
  }, []);
  // Only reuse a URL already loaded by an existing slide. Never sign or
  // request an extra protected frame for an inset. For View Once, require
  // the exact URL from this currently revealed session.
  const loadedFrameUrl = frame => {
    const url = readyFrames.get(frame);
    return post.mode === "once" && post.items?.[frame]?.imageUrl !== url ? null : url;
  };
  const motion = useRollMotion({
    enabled,
    ready: Boolean(loadedFrameUrl(index)),
    index,
    count: post.items?.length || 1,
    onAdvance: onIndexChange,
  });


  const moveTo = React.useCallback((nextIndex) => {
    const last = Math.max(0, (post.items?.length || 1) - 1);
    onIndexChange?.(Math.max(0, Math.min(last, nextIndex)));
  }, [onIndexChange, post.items?.length]);

  React.useEffect(() => {
    moveTo(index);
    setDragX(0);
    setDragging(false);
    gestureRef.current = null;
  }, [moveTo, post.id]);

  React.useEffect(() => {
    const handleKeyDown = (event) => {
      if (post.items?.length < 2) return;
      if (event.target?.closest?.("input, textarea, select, [contenteditable='true'], button, a")) return;

      if (event.key === "ArrowLeft") {
        motion.pause();
        event.preventDefault();
        moveTo(index - 1);
      } else if (event.key === "ArrowRight") {
        motion.pause();
        event.preventDefault();
        moveTo(index + 1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [index, moveTo, post.items?.length]);

  const handlePointerDown = (event) => {
    if (post.items?.length < 2) return;
    if (event.isPrimary === false) return;
    if (event.button !== undefined && event.button !== 0) return;
    if (event.target?.closest?.("[data-media-interactive], button, input, textarea, select, video, audio, a")) return;

    motion.pause();
    gestureRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      axis: null,
      startTime: performance.now(),
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;

    const deltaX = event.clientX - gesture.startX;
    const deltaY = event.clientY - gesture.startY;
    gesture.lastX = event.clientX;

    if (!gesture.axis && (Math.abs(deltaX) > 8 || Math.abs(deltaY) > 8)) {
      gesture.axis = Math.abs(deltaX) > Math.abs(deltaY) ? "x" : "y";
    }

    if (gesture.axis !== "x") return;

    const atStart = index === 0 && deltaX > 0;
    const atEnd = index === (post.items?.length || 1) - 1 && deltaX < 0;
    setDragging(true);
    setDragX(deltaX * (atStart || atEnd ? 0.28 : 1));
  };

  const finishPointer = (event) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;

    const deltaX = event.clientX - gesture.startX;
    const elapsed = Math.max(1, performance.now() - gesture.startTime);
    const velocity = Math.abs(deltaX) / elapsed;
    const threshold = Math.max(52, Math.min(112, (viewportRef.current?.clientWidth || 320) * 0.16));
    const fastEnough = velocity > 0.42 && Math.abs(deltaX) > 26;

    if (gesture.axis === "x") {
      if (deltaX < -threshold || (fastEnough && deltaX < -26)) moveTo(index + 1);
      if (deltaX > threshold || (fastEnough && deltaX > 26)) moveTo(index - 1);
    }

    setDragX(0);
    setDragging(false);
    gestureRef.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  return (
    <div
      ref={viewportRef}
      className="post-media-viewport"
      role="group"
      aria-label="Photo viewer"
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishPointer}
      onPointerCancel={finishPointer}
    >
      <div
        className="post-media-track"
        style={{
          transform: `translate3d(calc(-${index * 100}% + ${dragX}px), 0, 0)`,
          transition: dragging ? "none" : "transform 280ms cubic-bezier(.22,.61,.36,1)",
        }}
      >
        {(post.items || []).map((item, itemIndex) => (
          <div className="post-media-slide" key={item?.id || `${post.id}-${itemIndex}`}>
            <MediaFrame
              item={item}
              index={itemIndex}
              post={post}
              onUserSelect={onUserSelect}
              musicMuted={musicMuted}
              musicPlaying={musicPlaying}
              onToggleMusic={onToggleMusic}
              distanceLabel={distanceLabel}
              blurred={post.mode === "once" && (onceViewedAtOpen || !revealedOnce)}
              alreadyViewed={post.mode === "once" && onceViewedAtOpen}
              onImageError={() => { if (index === itemIndex) motion.pause(); onImageError?.(); }}
              onMediaReady={style === "classic" ? undefined : onMediaReady}
              motionStyle={enabled && index === itemIndex ? style : "classic"}
              motionPlaying={motion.playing && index === itemIndex}
              echoUrl={enabled && index === itemIndex ? loadedFrameUrl(itemIndex - 1) : null}
              nestedEchoUrl={enabled && index === itemIndex ? loadedFrameUrl(itemIndex - 2) : null}
              onReveal={() => {
                if (itemIndex !== index || post.mode !== "once" || revealedOnce) return;
                onReveal?.();
              }}
            />
          </div>
        ))}
      </div>
      {enabled && <RollMotionControls playing={motion.playing} onToggle={motion.toggle} />}
      {post.items?.length > 1 && (
        <span className="post-media-counter flicd-mono" aria-live="polite">
          {index + 1}/{post.items.length}
        </span>
      )}
    </div>
  );
}

export function DumpCard({
  post,
  onOpen,
  onLike,
  onCommentOpen,
  onKeep,
  currentUserId = null,
  likePending = false,
}) {
  const [musicMuted, setMusicMuted] = React.useState(false);
  const [musicPlaying, setMusicPlaying] = React.useState(false);
  const postId = post.id;
  const audioUrl = post.musicTrack?.audio_url;

  const toggleFeedMusic = React.useCallback(() => {
    if (!audioUrl) return;

    const activeAudio = getActiveAudio();
    const isOwnAudio = activeAudio?.dataset?.flicdPostId === String(postId);

    if (isOwnAudio) {
      if (activeAudio.muted) {
        activeAudio.muted = false;
        setAudioMuted(false);
        activeAudio.play().then(() => {
          setMusicMuted(false);
          setMusicPlaying(true);
        }).catch(() => {
          setAudioMuted(true);
          setMusicMuted(true);
        });
      } else if (activeAudio.paused) {
        activeAudio.play().then(() => {
          setMusicMuted(false);
          setMusicPlaying(true);
        }).catch(() => {});
      } else {
        setAudioMuted(true);
        setMusicMuted(true);
        setMusicPlaying(false);
      }
      return;
    }

    const audio = playAudioUrl(audioUrl, {
      loop: true,
      muted: false,
    });

    if (!audio) return;
    audio.dataset.flicdPostId = String(postId);
    audio.addEventListener?.('play', () => setMusicPlaying(true));
    audio.addEventListener?.('pause', () => setMusicPlaying(false));
    setMusicMuted(false);
    setMusicPlaying(!audio.paused);
  }, [postId, audioUrl]);

  React.useEffect(() => () => {
    const audio = getActiveAudio();
    if (audio?.dataset?.flicdPostId === String(post.id)) stopAudio();
  }, [post.id]);

  const expired = timeLeft(post) === "expired";
  const viewOnceLocked = post.mode === "once";
  const ownOnce = viewOnceLocked && Boolean(currentUserId && post.authorId === currentUserId);
  const alreadyViewed = viewOnceLocked && !ownOnce && Boolean(post.viewed);
  const firstItem = (post.items || []).find((item) => item?.imageUrl || item?.imagePath);
  // A view-once feed card has no raw media source. Render its private placeholder.
  const firstImage = useDumpMediaUrl(firstItem, !viewOnceLocked);

  return (
    <article className="post-card" style={{ width: "100%", opacity: expired ? 0.45 : 1 }}>
      <div className="post-media-button">
        <div
          className={"post-media post-feed-media" + (!firstImage ? " post-media-placeholder" : "")}
          style={{
            background: gradients[(Number(post.id) || 0) % gradients.length],
            position: "relative",
            overflow: "hidden",
          }}
        >
          <button
            type="button"
            className="post-media-open-hitarea"
            onClick={() => onOpen?.(post)}
            disabled={expired}
            aria-label={ownOnce ? "Open your view-once post" : alreadyViewed ? "Open already viewed once post" : "Open post"}
          />
          {firstImage && (
            <img
              src={firstImage}
              alt=""
              className="post-feed-media-image"
              style={{
                width: "100%",
                height: "auto",
                opacity: viewOnceLocked ? 0.22 : 0.92,
                filter: viewOnceLocked ? "blur(42px)" : "none",
                transform: viewOnceLocked ? "scale(1.14)" : "none",
              }}
            />
          )}
          <PostMetadataOverlay post={post} onToggleMusic={toggleFeedMusic} musicMuted={musicMuted} musicPlaying={musicPlaying} />
          {viewOnceLocked && (
            <div className="view-once-feed-overlay" aria-label={ownOnce ? "Your view-once post" : alreadyViewed ? "Already viewed once" : "View once"}>
              <Eye size={20} />
              <strong>{ownOnce ? "Your view-once post" : alreadyViewed ? "Already viewed once" : "View once"}</strong>
              <span>{ownOnce ? "You can reopen this post while it exists." : alreadyViewed ? "This image stays blurred." : "Tap to open once"}</span>
            </div>
          )}
          <div className="post-feed-status" style={{ position: "absolute", top: 12, left: 12, right: 12, zIndex: 2, display: "flex", justifyContent: "space-between", alignItems: "flex-start", width: "auto" }}>
            <span className="tag">{post.mood}</span>
            <span className="tag flicd-mono" style={{ color: post.mode === "once" ? "var(--danger)" : "var(--amber)" }}>
              {post.mode === "once" && <Eye size={11} style={{ marginRight: 4 }} />}
              {ownOnce ? "your post" : alreadyViewed ? "already viewed" : timeLeft(post)}
            </span>
          </div>
        </div>
      </div>

      <div className="post-feed-actions" aria-label="Post actions">
        <button
          type="button"
          className="post-feed-action"
          disabled={expired || likePending}
          aria-label={post.liked ? "Unlike" : "Like"}
          onClick={() => onLike?.(post.id)}
        >
          <Heart size={18} fill={post.liked ? "var(--amber)" : "none"} color={post.liked ? "var(--amber)" : "currentColor"} />
          <span>{post.likes}</span>
        </button>
        <button
          type="button"
          className="post-feed-action"
          disabled={expired}
          aria-label={"Open comments" + (post.comments?.length ? " (" + post.comments.length + ")" : "")}
          onClick={() => !expired && onCommentOpen?.(post)}
        >
          <MessageCircle size={18} />
          <span>{post.comments?.length || 0}</span>
        </button>
        {post.mode !== "once" && (
          <button
            type="button"
            className="post-feed-action"
            disabled={!post.allowOthersToKeep}
            aria-label={post.allowOthersToKeep ? "Keep" : "Keep unavailable"}
            onClick={() => onKeep?.(post, 0)}
          >
            <Bookmark size={18} />
          </button>
        )}
      </div>

      <div className="post-feed-meta">
        <strong>@{post.authorName || post.author}</strong>
        <div className="subtitle post-feed-context">{post.context || "shared a moment"}</div>
      </div>
    </article>
  );
}
export default function Home({dumps,activeSpace,onOpen,onCommentOpen,onLike,onKeep,currentUserId=null,pendingLikeIds = new Set(),onUserSelect,onNotifications,notificationsUnread=0,loading=false,error='',onRetry,onSwitchSpaces}){
  const visible=dumps.filter(d=>d.channel===activeSpace.id);
  const inOtherSpaces=dumps.filter(d=>d.channel!==activeSpace.id).length;

  if(loading){
    return <div className="screen"><div className="stack">{[0,1,2].map(key=><div key={key} className="feed-skeleton card" data-testid="feed-skeleton" aria-hidden="true"/> )}</div></div>;
  }

  if(error){
    return <div className="screen"><div className="stack"><EmptyState title="Could not load your feed" text="Something went wrong while loading your moments." action={onRetry?<button className="btn" type="button" onClick={onRetry}>Try again</button>:null}/></div></div>;
  }

  return <div className="screen home-screen" style={{position:'relative'}}>
    <SeasonalOverlay/>
    <div className="topbar home-topbar">
      <div className="home-wordmark">Flic'd</div>
      <button type="button" className="btn icon-btn" onClick={onNotifications} aria-label="Notifications" style={{position:"relative"}}>
        <Bell size={19}/>
        {notificationsUnread>0&&<span className="nav-unread-badge">{notificationsUnread>9?"9+":notificationsUnread}</span>}
      </button>
    </div>
    <div className="stack">{visible.length===0?<EmptyState
      title="Nothing in this space yet"
      text={inOtherSpaces
        ? `No active posts in ${activeSpace.label || activeSpace.id}. You have ${inOtherSpaces} post${inOtherSpaces===1?"":"s"} in other spaces.`
        : "Only posts from the last 24 hours appear here. Follow people or create a new dump."}
      action={inOtherSpaces && onSwitchSpaces ? <button className="btn" type="button" onClick={onSwitchSpaces}>Switch spaces</button> : null}
    />:visible.map(p=><DumpCard key={p.id} post={p} onOpen={onOpen} onCommentOpen={onCommentOpen} onLike={onLike} onKeep={onKeep} currentUserId={currentUserId} likePending={pendingLikeIds.has(p.id)}/>)}</div>
  </div>;
}

function SavedCommentMedia({comment}){
  const [url,setUrl]=React.useState(comment?.media_url||'');
  const [error,setError]=React.useState(null);

  React.useEffect(()=>{
    let active=true;
    setError(null);
    if(comment?.media_url){
      setUrl(comment.media_url);
      return ()=>{active=false;};
    }
    if(!comment?.media_path){
      setUrl('');
      return undefined;
    }
    getCommentMediaUrl(comment).then((resolvedUrl)=>{
      if(active)setUrl(resolvedUrl||'');
    }).catch((loadError)=>{
      if(active)setError(loadError);
    });
    return ()=>{active=false;};
  },[comment?.media_path,comment?.media_url]);

  if(comment?.media_type==='gif'){
    return <div className="comment-media">{error?<span className="subtitle">GIF unavailable.</span>:url?<img aria-label="GIF comment" src={url} alt={comment?.media_metadata?.title||'GIF comment'} style={{maxWidth:'100%',borderRadius:14,display:'block'}}/>:<span className="subtitle">Loading GIF…</span>}</div>;
  }

  if(comment?.media_type==='video'){
    const durationSeconds=Number(comment?.media_metadata?.duration_seconds);
    const durationLabel=Number.isFinite(durationSeconds)&&durationSeconds>0?`${Math.round(durationSeconds)}s`:null;
    return <div className="comment-media" aria-label="Saved video comment"><div style={{position:'relative'}}>{error?<span className="subtitle">Video unavailable.</span>:url?<video aria-label="Video comment" controls src={url}/>:<span className="subtitle">Loading video…</span>}{durationLabel&&<span className="tag flicd-mono" style={{position:'absolute',top:8,right:8}}>{durationLabel}</span>}</div></div>;
  }

  return <div className="comment-media" aria-label="Saved audio comment">{error?<span className="subtitle">Audio unavailable.</span>:url?<audio aria-label="Audio comment" controls src={url}/>:<span className="subtitle">Loading audio…</span>}</div>;
}

const REPORT_REASONS=[
  ['spam','Spam'],
  ['harassment','Harassment or bullying'],
  ['hate','Hate or abuse'],
  ['violence','Violence or threats'],
  ['sexual','Sexual content'],
  ['other','Other'],
];

export function Viewer(props){
  return <ViewerSession key={JSON.stringify([props.post.id, props.post.mode, props.currentUserId])} {...props} />;
}

// Keep detailed gateway errors in developer tools; the UI displays only a safe
// status and recovery guidance, never an auth token, media path or SQL detail.
function describeOwnerPhotoFailure(error) {
  if (error?.status === 401) return "Your media session needs a new sign-in (401). Sign in again, then retry.";
  if (error?.status === 403) return "Your original photo request was denied (403). Check that you're signed into the creator account.";
  if (error?.status === 415) return "The original photo format could not be delivered (415).";
  if (error?.status === 503) return "The original photo service is temporarily unavailable (503). Check the local media gateway and retry.";
  if (error?.message?.includes("identities")) return "This post has no usable original-photo ID. Reopen it in the latest build.";
  if (error?.message?.includes("metadata could not be verified")) return "The private gateway returned unverified creator photo details. Check the post HTTP status in the gateway terminal.";
  if (error?.message?.includes("Authenticated context changed")) return "Your signed-in account changed while opening the photo. Refresh the page and retry.";
  if (error?.message?.includes("Authenticated session changed")) return "Your sign-in session changed while opening the photo. Sign in again and retry.";
  if (error?.message?.includes("not configured")) return "The local media gateway isn't configured. Restart Vite with the staging gateway setting.";
  if (error instanceof TypeError && /fetch/i.test(error.message)) return "Could not reach the local media gateway. Check port 8787, then retry.";
  return "Your original photos could not be loaded. Retry or check the local media gateway.";
}

function ViewerSession({post,onClose,onLike,onComment,onKeep,onMarkViewed,likePending=false,currentUserId=null,authScope=null,onDeleteComment,onReportComment,onUserSelect,initialCommentsOpen=false}){
  const account=useAccountScope();
  // An exact owner identity only selects the UI path. The gateway verifies
  // the signed-in owner's identity against the persisted Dump for every frame.
  const isOwnOnce = post.mode === "once" && Boolean(currentUserId && post.authorId === currentUserId);
  const [text,setText]=React.useState('');
  const [index,setIndex]=React.useState(0);
  const [commentsOpen,setCommentsOpen]=React.useState(Boolean(initialCommentsOpen));
  // Parent view acknowledgements must not relock a reveal in this session.
  const [onceViewedAtOpen]=React.useState(()=>Boolean(post.mode === "once" && post.viewed && !isOwnOnce));
  const [recording,setRecording]=React.useState(false);
  const [voiceReviewBlob,setVoiceReviewBlob]=React.useState(null);
  const [voiceReviewUrl,setVoiceReviewUrl]=React.useState('');
  const [pendingComment,setPendingComment]=React.useState(null);
  const [pendingVideoUrl,setPendingVideoUrl]=React.useState('');
  const [commentSending,setCommentSending]=React.useState(false);
  const [resolvedCurrentUserId,setResolvedCurrentUserId]=React.useState(currentUserId);
  const [deletingCommentId,setDeletingCommentId]=React.useState(null);
  const [deletedCommentIds,setDeletedCommentIds]=React.useState(()=>new Set());
  const [reportingCommentId,setReportingCommentId]=React.useState(null);
  const [reporting,setReporting]=React.useState(false);
  const [reportedCommentIds,setReportedCommentIds]=React.useState(()=>new Set());
  const [musicMuted,setMusicMuted]=React.useState(false);
  const [musicPlaying,setMusicPlaying]=React.useState(false);
  const [viewerLocation,setViewerLocation]=React.useState(null);
  const [revealedOnce,setRevealedOnce]=React.useState(post.mode !== "once" || isOwnOnce);
  const [unlockedMediaUrls,setUnlockedMediaUrls]=React.useState(null);
  const [sessionItems,setSessionItems]=React.useState(null);
  const [sessionEnded,setSessionEnded]=React.useState(false);
  const [claimedHere,setClaimedHere]=React.useState(false);
  const [unlockingOnce,setUnlockingOnce]=React.useState(false);
  const [unlockError,setUnlockError]=React.useState('');
  const [ownerLoadAttempt,setOwnerLoadAttempt]=React.useState(0);
  const [ownerLoading,setOwnerLoading]=React.useState(false);
  const [reportError,setReportError]=React.useState('');
  const [reportMessage,setReportMessage]=React.useState('');
  const [gifPickerOpen,setGifPickerOpen]=React.useState(false);
  const [videoPickerOpen,setVideoPickerOpen]=React.useState(false);
  const recorderRef=React.useRef(null);
  const unsubscribeRef=React.useRef(null);
  const mediaSessionRef=React.useRef(null);

  const mountedRef=React.useRef(true);
  const revealPendingRef=React.useRef(false);
  const onceLocked=!isOwnOnce && (onceViewedAtOpen || sessionEnded || Boolean(post.mode === "once" && post.viewed && !revealedOnce && !claimedHere));
  const viewerPost = post.mode === "once"
    ? { ...post, items: (sessionItems || (post.items?.length ? post.items : [{}])).map((item, itemIndex) => ({
        ...item,
        imagePath: null,
        mediaBucket: PRIVATE_DUMP_MEDIA_BUCKET,
        imageUrl: revealedOnce && !onceLocked ? unlockedMediaUrls?.[itemIndex] || null : null,
      })) }
    : post;

  React.useEffect(() => {
    mountedRef.current=true;
    return () => { mountedRef.current=false; void mediaSessionRef.current?.close(); };
  }, []);

  React.useEffect(() => {
    if (!isOwnOnce) return undefined;
    let active = true;
    let page;
    let timeout;
    setOwnerLoading(true);
    setUnlockError("");
    setUnlockedMediaUrls(null);
    try {
      // Anchor owner media to AccountApp, not a transient StrictMode effect.
      // The gateway still verifies the creator and session on every frame.
      const scope = authScope ? captureAuthScope(authScope) : account.capture();
      page = createOwnerMediaSession(post.items || [], { authScope: scope, dumpId: post.id });
      mediaSessionRef.current = page;
      // A hung local gateway must not leave an invisible, unrecoverable viewer.
      timeout = setTimeout(() => {
        if (!active || !account.isCurrent()) return;
        active = false;
        void page?.close();
        if (mediaSessionRef.current === page) mediaSessionRef.current = null;
        setOwnerLoading(false);
        setUnlockError("Original photo request timed out. Check the local media gateway, then retry.");
      }, 15000);
      void page.loadFrames().then((urls) => {
        if (active && account.isCurrent()) {
          // View Once feed rows intentionally omit dump_items under RLS.
          // The gateway supplies item IDs and notes without private paths.
          if (Array.isArray(page.items) && page.items.length) setSessionItems(page.items);
          setUnlockedMediaUrls(urls);
          setUnlockError("");
          setOwnerLoading(false);
        }
      }).catch((error) => {
        if (active && account.isCurrent()) {
          console.error("Unable to load owner's original photo:", error?.status ?? error?.name ?? "media_unavailable");
          setOwnerLoading(false);
          setUnlockError(describeOwnerPhotoFailure(error));
        }
      }).finally(() => clearTimeout(timeout));
    } catch (error) {
      if (account.isCurrent()) {
        console.error("Unable to start owner photo session:", error?.name ?? "invalid_session");
        setOwnerLoading(false);
        setUnlockError(describeOwnerPhotoFailure(error));
      }
    }
    return () => {
      active = false;
      clearTimeout(timeout);
      void page?.close();
      if (mediaSessionRef.current === page) mediaSessionRef.current = null;
    };
  }, [isOwnOnce, post.id, post.items, account, authScope, ownerLoadAttempt]);
  const closeViewer=React.useCallback(() => {
    void mediaSessionRef.current?.close();
    onClose?.();
  }, [onClose]);

  React.useEffect(() => {
    setCommentsOpen(Boolean(initialCommentsOpen));
  }, [initialCommentsOpen]);

  React.useEffect(() => {
    const track = post.musicTrack;
    setMusicMuted(false);
    setMusicPlaying(false);

    if (!track?.audio_url) {
      stopAudio();
      return undefined;
    }

    let active = true;
    const existing = getActiveAudio();
    const audio = existing?.src === track.audio_url
      ? existing
      : playAudioUrl(track.audio_url, { loop: true, muted: false });

    if (!audio) return () => { active = false; };

    const handlePlay = () => active && setMusicPlaying(true);
    const handlePause = () => active && setMusicPlaying(false);
    audio.addEventListener?.("play", handlePlay);
    audio.addEventListener?.("pause", handlePause);

    return () => {
      active = false;
      audio.removeEventListener?.("play", handlePlay);
      audio.removeEventListener?.("pause", handlePause);
      stopAudio();
    };
  }, [post.id, post.musicTrack?.audio_url]);

  React.useEffect(() => {
    const location = post.location;
    if (!location || !Number.isFinite(Number(location.latitude)) || !Number.isFinite(Number(location.longitude))) {
      setViewerLocation(null);
      return undefined;
    }

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setViewerLocation(null);
      return undefined;
    }

    let active = true;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (active) {
          setViewerLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        }
      },
      () => {
        if (active) setViewerLocation(null);
      },
      { enableHighAccuracy: false, maximumAge: 300000, timeout: 8000 },
    );

    return () => { active = false; };
  }, [post.location?.latitude, post.location?.longitude]);

  const toggleMusic = () => {
    const audio = getActiveAudio();
    const audioUrl = post.musicTrack?.audio_url;
    if (!audioUrl) return;

    if (!audio || audio.src !== audioUrl) {
      const next = playAudioUrl(audioUrl, { loop: true, muted: false });
      if (next) setMusicPlaying(!next.paused);
      return;
    }

    if (audio.muted) {
      audio.muted = false;
      setAudioMuted(false);
      audio.play().then(() => {
        setMusicMuted(false);
        setMusicPlaying(true);
      }).catch(() => {});
      return;
    }

    if (audio.paused) {
      audio.play().then(() => {
        setMusicMuted(false);
        setMusicPlaying(true);
      }).catch(() => {});
      return;
    }

    setAudioMuted(true);
    setMusicMuted(true);
    setMusicPlaying(false);
  };

  React.useEffect(()=>{
    if(currentUserId){
      setResolvedCurrentUserId(currentUserId);
      return undefined;
    }
    let active=true;
    getCurrentUserId().then((id)=>{
      if(active)setResolvedCurrentUserId(id);
    }).catch(()=>{});
    return ()=>{active=false;};
  },[currentUserId]);

  React.useEffect(()=>()=>{unsubscribeRef.current?.();recorderRef.current?.cancel();},[]);

  React.useEffect(() => {
    if (typeof document === "undefined") return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  React.useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") closeViewer();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeViewer]);

  React.useEffect(()=>{
    if(!voiceReviewBlob){
      setVoiceReviewUrl('');
      return undefined;
    }
    if(typeof URL?.createObjectURL!=='function') return undefined;
    const url=URL.createObjectURL(voiceReviewBlob);
    setVoiceReviewUrl(url);
    return ()=>URL.revokeObjectURL?.(url);
  },[voiceReviewBlob]);

  React.useEffect(()=>{
    if(pendingComment?.media_type!=='video'||!pendingComment?.media_blob||typeof URL?.createObjectURL!=='function'){
      setPendingVideoUrl('');
      return undefined;
    }
    const url=URL.createObjectURL(pendingComment.media_blob);
    setPendingVideoUrl(url);
    return ()=>URL.revokeObjectURL?.(url);
  },[pendingComment]);

  const confirmAttachmentReplace=(nextType)=>{
    if(!pendingComment||pendingComment.media_type===nextType)return true;
    if(typeof window==='undefined'||typeof window.confirm!=='function')return true;
    return window.confirm('Replace the current attachment?');
  };

  const openAttachmentPicker=(type)=>{
    if(!confirmAttachmentReplace(type))return;
    if(type==='gif'){
      setVideoPickerOpen(false);
      setGifPickerOpen(true);
    }else{
      setGifPickerOpen(false);
      setVideoPickerOpen(true);
    }
  };

  const handleVoice=async()=>{
    if(recording){recorderRef.current?.stop();return;}
    if(pendingComment&&!confirmAttachmentReplace('audio'))return;
    setPendingComment(null);
    const recorder=recorderRef.current||createVoiceCommentRecorder();
    recorderRef.current=recorder;
    unsubscribeRef.current?.();
    unsubscribeRef.current=recorder.subscribe?.((state)=>{
      setRecording(state==='recording');
      if(state==='review')setVoiceReviewBlob(recorder.getBlob?.()||null);
      if(state==='idle')setVoiceReviewBlob(null);
    });
    try{
      await recorder.start();
      setRecording(true);
    }catch{
      setRecording(false);
    }
  };

  const handleGifSelect=(gif)=>{
    if(!gif?.mediaUrl)return;
    setText('');
    setPendingComment({media_type:'gif',media_url:gif.mediaUrl,media_metadata:{provider:'giphy',id:gif.id,title:gif.title||''}});
    setGifPickerOpen(false);
  };

  const handleVideoSelect=(video)=>{
    if(!video?.mediaBlob)return;
    setText('');
    setPendingComment({media_type:'video',media_blob:video.mediaBlob,media_metadata:video.mediaMetadata||null});
    setVideoPickerOpen(false);
  };

  const cancelVoice=()=>{
    recorderRef.current?.cancel();
    setRecording(false);
    setVoiceReviewBlob(null);
  };

  const sendVoice=()=>{
    const blob=voiceReviewBlob||recorderRef.current?.getBlob?.();
    if(!blob)return;
    onComment?.(post.id,{media_type:'audio',media_blob:blob});
    recorderRef.current?.cancel();
    setVoiceReviewBlob(null);
  };

  const removeAttachment=()=>setPendingComment(null);

  const sendComment=async()=>{
    if(commentSending)return;
    const input=pendingComment||text.trim();
    if(!input)return;
    setCommentSending(true);
    try{
      const result=await onComment?.(post.id,input);
      if(result!==null){
        setPendingComment(null);
        setText('');
      }
    }finally{
      setCommentSending(false);
    }
  };

  const handleDeleteComment=async(commentId)=>{
    if(deletingCommentId)return;
    const handler=onDeleteComment||deleteComment;
    setDeletingCommentId(commentId);
    let scope;
    try{
      scope=account.capture();
      const result=await handler(commentId,scope);
      if(!scope.isCurrent())return;
      if(result!==false){
        setDeletedCommentIds((current)=>{
          const next=new Set(current);
          next.add(commentId);
          return next;
        });
      }
    }catch(error){
      if(scope?.isCurrent())setReportMessage(error.message||'Could not delete this comment.');
    }finally{
      if(scope?.isCurrent())setDeletingCommentId(null);
    }
  };

  const handleReportComment=async(reason)=>{
    if(!reportingCommentId||reporting)return;
    const handler=onReportComment||reportComment;
    setReporting(true);
    setReportError('');
    let scope;
    try{
      scope=account.capture();
      const result=await handler(reportingCommentId,reason,scope);
      if(!scope.isCurrent())return;
      if(result!==false){
        setReportedCommentIds((current)=>{
          const next=new Set(current);
          next.add(reportingCommentId);
          return next;
        });
        setReportingCommentId(null);
        setReportMessage('Comment reported.');
      }
    }catch(error){
      if(scope?.isCurrent())setReportError(error.message||'Could not report this comment.');
    }finally{
      if(scope?.isCurrent())setReporting(false);
    }
  };

  const visibleComments=(post.comments||[]).filter((comment)=>!deletedCommentIds.has(comment.id));
  const pendingType=pendingComment?.media_type;
  const openCommentAuthor=(comment)=>onUserSelect?.({id:comment.user_id,username:comment.from});

  const isOwnPost = Boolean(resolvedCurrentUserId && (post.authorId === resolvedCurrentUserId || post.author === resolvedCurrentUserId));
  const canKeep = post.mode === "24h" && (isOwnPost || Boolean(post.allowOthersToKeep));
  const distanceLabel = viewerLocation && post.location
    ? formatDistanceKm(distanceKm(
        viewerLocation.latitude,
        viewerLocation.longitude,
        post.location.latitude,
        post.location.longitude,
      ))
    : "";

  const authorLabel = post.authorName || post.author || "unknown";
  const hasCaption = Boolean(post.caption || post.items?.[0]?.note);
  const mediaCount = viewerPost.items?.length || 1;

  return (
    <div
      className="screen viewer-screen viewer-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Viewing @${authorLabel}`}
      aria-busy={unlockingOnce || ownerLoading}
    >
      <div className="viewer-surface">
        <div className="viewer-media-layer">
          <SwipeMediaCarousel
            post={viewerPost}
            index={index}
            onIndexChange={setIndex}
            onUserSelect={onUserSelect}
            musicMuted={musicMuted}
            musicPlaying={musicPlaying}
            onToggleMusic={toggleMusic}
            distanceLabel={distanceLabel}
            onImageError={isOwnOnce ? () => setUnlockError("Your browser could not display this original photo. Retry photo.") : undefined}
            revealedOnce={revealedOnce}
            motionAllowed={!commentsOpen && !unlockingOnce && !ownerLoading && !unlockError && (post.mode !== "once" || (revealedOnce && !onceLocked && Boolean(unlockedMediaUrls?.length)))}
            onceViewedAtOpen={onceLocked}
            onReveal={async () => {
              if (post.mode !== "once" || isOwnOnce || onceLocked || revealedOnce || revealPendingRef.current) return;
              revealPendingRef.current=true;
              setUnlockingOnce(true);
              setUnlockError('');
              try {
                if (typeof onMarkViewed !== "function") throw new Error("A view acknowledgement handler is required.");
                if (!mediaSessionRef.current) mediaSessionRef.current=createOnceMediaSession(post.id, {
                  authScope: account.capture(),
                  onEnded: () => {
                    if (!mountedRef.current || !account.isCurrent()) return;
                    setSessionEnded(true); setRevealedOnce(false); setUnlockedMediaUrls(null);
                    setUnlockError("This viewing session has ended. Its allowance remains consumed.");
                  },
                });
                const receipt=await mediaSessionRef.current.claim();
                if (!mountedRef.current) return;
                setClaimedHere(true);
                const confirmed = await onMarkViewed(post.id,receipt);
                if (confirmed !== true) throw new Error("View acknowledgement was not confirmed.");
                if (!mountedRef.current) return;
                // Committed receipt precedes every byte request. No browser
                // Storage signing or public-URL fallback for View Once.
                const urls=await mediaSessionRef.current.loadFrames();
                if (!mountedRef.current) return;
                setSessionItems(receipt.items);
                setUnlockedMediaUrls(urls);
                setRevealedOnce(true);
              } catch {
                if (mountedRef.current) setUnlockError("Could not confirm this view. Check your connection and try again. If the request completed, the post may already be consumed.");
              } finally {
                revealPendingRef.current=false;
                if (mountedRef.current) setUnlockingOnce(false);
              }
            }}
          />
        </div>

        <div className="viewer-scrim-layer" aria-hidden="true" />

        {(unlockingOnce || unlockError || (isOwnOnce && ownerLoading)) && (
          <div role={unlockError ? "alert" : "status"} className="subtitle" style={{ position: "absolute", top: "max(64px, env(safe-area-inset-top))", left: 16, right: 16, zIndex: 40, padding: "12px 16px", borderRadius: 12, color: "var(--text)", background: "rgba(5,6,8,.94)" }}>
            {unlockError || (isOwnOnce ? "Loading original photo…" : "Confirming view…")}
            {isOwnOnce && unlockError && (
              <button
                type="button"
                className="btn"
                style={{ marginLeft: 12 }}
                onClick={() => setOwnerLoadAttempt((value) => value + 1)}
              >
                Retry photo
              </button>
            )}
          </div>
        )}

        <div className="viewer-top-layer">
          <div className="viewer-top-status">
            <span className="tag flicd-mono">{timeLeft(post)}</span>
          </div>

          <div
            className="viewer-progress"
            role="progressbar"
            aria-label={`Media ${index + 1} of ${mediaCount}`}
            aria-valuemin={1}
            aria-valuemax={mediaCount}
            aria-valuenow={index + 1}
            style={{ "--viewer-segments": mediaCount }}
          >
            {(viewerPost.items || [null]).map((_, itemIndex) => (
              <span
                key={`progress-${itemIndex}`}
                className={`viewer-progress-segment${itemIndex === index ? " is-active" : ""}`}
                aria-hidden="true"
              />
            ))}
          </div>

          <button
            className="btn icon-btn viewer-close-button"
            type="button"
            onClick={closeViewer}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className="viewer-actions-rail" aria-label="Post actions">
          <button
            className="viewer-action"
            type="button"
            disabled={likePending}
            aria-label={post.liked ? "Unlike" : "Like"}
            aria-pressed={Boolean(post.liked)}
            onClick={() => onLike?.(post.id)}
          >
            <span className="viewer-action-icon">
              <Heart size={21} fill={post.liked ? "var(--amber)" : "none"} color={post.liked ? "var(--amber)" : "currentColor"} />
            </span>
            <span className="viewer-action-count">{post.likes}</span>
          </button>

          <button
            className="viewer-action"
            type="button"
            aria-label="Comments"
            aria-expanded={commentsOpen}
            onClick={() => setCommentsOpen(true)}
          >
            <span className="viewer-action-icon"><MessageCircle size={21} /></span>
            <span className="viewer-action-count">{post.comments?.length || 0}</span>
          </button>

          <button
            className="viewer-action"
            type="button"
            disabled={!canKeep}
            aria-label={canKeep ? "Keep" : "Keep unavailable"}
            onClick={() => canKeep && onKeep?.(post, index)}
          >
            <span className="viewer-action-icon"><Bookmark size={21} /></span>
            <span className="viewer-action-count">{canKeep ? "Keep" : "Locked"}</span>
          </button>

          {post.musicTrack?.audio_url && (
            <button
              type="button"
              className="viewer-action"
              data-media-interactive="true"
              onClick={(event) => {
                event.stopPropagation();
                toggleMusic();
              }}
              aria-label={musicMuted ? "Unmute post music" : "Mute post music"}
              aria-pressed={musicMuted}
            >
              <span className="viewer-action-icon">
                {musicMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
              </span>
              <span className="viewer-action-count">{musicPlaying ? "Music on" : "Music"}</span>
            </button>
          )}
        </div>

        <div className="viewer-bottom-layer">
          <div className="viewer-identity-row">
            {onUserSelect ? (
              <button
                type="button"
                className="viewer-author"
                onClick={() => onUserSelect({ id: post.authorId || post.author, username: authorLabel })}
              >
                @{authorLabel}
              </button>
            ) : (
              <span className="viewer-author">@{authorLabel}</span>
            )}
            <span className="viewer-mood">· {post.mood}</span>
          </div>

          {hasCaption && (
            <section className="post-caption-section" aria-label="Caption">
              <div className="eyebrow">Caption</div>
              <p>{post.caption || post.items?.[0]?.note}</p>
            </section>
          )}
        </div>

        {commentsOpen && (
          <>
            <button
              type="button"
              className="comment-sheet-scrim"
              aria-label="Close comments"
              onClick={() => setCommentsOpen(false)}
            />

            <section
              className="post-conversation viewer-comments comment-sheet"
              aria-label="Conversation"
            >
          {commentsOpen && (
            <div className="comment-sheet-header">
              <div className="comment-sheet-handle" aria-hidden="true" />
              <strong>Comments</strong>
              <button
                type="button"
                className="btn icon-btn"
                aria-label="Close comments"
                onClick={() => setCommentsOpen(false)}
              >
                ×
              </button>
            </div>
          )}

          <div className="post-comment-summary">
            {visibleComments.length === 0 && <p className="subtitle">No comments yet.</p>}
            {commentsOpen && (
              <div className="stack post-comment-list">
                {visibleComments.map(c => (
                  <div key={c.id} className="comment-row">
                    {(c.media_type === "audio" || c.media_type === "video" || c.media_type === "gif")
                      ? <SavedCommentMedia comment={c} />
                      : (
                        <p className="subtitle">
                          {onUserSelect
                            ? <button type="button" className="comment-author-link" onClick={() => openCommentAuthor(c)} aria-label={`Open profile @${c.from}`}>@{c.from}</button>
                            : <strong style={{color:"var(--text)"}}>@{c.from}</strong>
                          } {c.text}
                        </p>
                      )}
                    {resolvedCurrentUserId && c.user_id === resolvedCurrentUserId && (
                      <button
                        className="btn comment-delete-btn"
                        type="button"
                        aria-label="Delete comment"
                        disabled={deletingCommentId === c.id}
                        onClick={() => handleDeleteComment(c.id)}
                      >
                        {deletingCommentId === c.id ? "Deleting…" : "Delete"}
                      </button>
                    )}
                    {resolvedCurrentUserId && c.user_id && c.user_id !== resolvedCurrentUserId && !reportedCommentIds.has(c.id) && (
                      <button
                        className="btn comment-report-btn"
                        type="button"
                        aria-label="Report comment"
                        disabled={reporting}
                        onClick={() => {
                          setReportMessage("");
                          setReportError("");
                          setReportingCommentId(c.id);
                        }}
                      >
                        Report
                      </button>
                    )}
                    {resolvedCurrentUserId && reportedCommentIds.has(c.id) && (
                      <span className="tag" aria-label="Comment reported">Reported</span>
                    )}
                  </div>
                ))}
              </div>
            )}
            {reportMessage && <p className="subtitle" role="status">{reportMessage}</p>}
          </div>

          {reportingCommentId && (
            <div
              className="modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label="Report comment"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget && !reporting) setReportingCommentId(null);
              }}
            >
              <div className="modal" style={{width:"100%",maxWidth:520}}>
                <div className="row" style={{justifyContent:"space-between",alignItems:"flex-start"}}>
                  <div>
                    <div className="eyebrow">Report comment</div>
                    <h2 style={{marginTop:4}}>Report this comment</h2>
                    <p className="subtitle" style={{marginTop:5}}>Choose the reason that best describes the problem.</p>
                  </div>
                  <button type="button" className="btn icon-btn" aria-label="Close report" disabled={reporting} onClick={() => setReportingCommentId(null)}>×</button>
                </div>
                <div className="stack" style={{marginTop:16}}>
                  {REPORT_REASONS.map(([value,label]) => (
                    <button key={value} type="button" className="card" disabled={reporting} onClick={() => handleReportComment(value)} style={{width:"100%",textAlign:"left",cursor:reporting?"wait":"pointer",opacity:reporting?0.65:1}}>
                      {label}
                    </button>
                  ))}
                </div>
                {reportError && <p className="subtitle" role="status" style={{marginTop:10,color:"var(--danger, #ff6b6b)"}}>{reportError}</p>}
                <div className="row" style={{justifyContent:"flex-end",marginTop:16}}>
                  <button type="button" className="btn" disabled={reporting} onClick={() => setReportingCommentId(null)}>Cancel</button>
                </div>
              </div>
            </div>
          )}

          {voiceReviewBlob ? (
            <div className="comment-composer row" aria-label="Voice comment review">
              <audio aria-label="Voice comment preview" controls src={voiceReviewUrl || undefined} />
              <button className="btn" type="button" aria-label="Cancel voice comment" onClick={cancelVoice}>Cancel</button>
              <button className="btn btn-primary" type="button" aria-label="Send voice comment" onClick={sendVoice}>Send</button>
            </div>
          ) : (
            <>
              {pendingComment && (
                <div className="comment-pending" aria-label={pendingType === "gif" ? "Pending GIF attachment" : pendingType === "video" ? "Pending video attachment" : ""}>
                  {pendingType === "gif" && <img src={pendingComment.media_url} alt={pendingComment.media_metadata?.title || "GIF attachment"} />}
                  {pendingType === "video" && (
                    <div className="comment-pending__video-wrap">
                      {pendingVideoUrl ? <video aria-label="Pending video preview" controls src={pendingVideoUrl} /> : <span className="subtitle">Preparing video preview…</span>}
                      {Number.isFinite(Number(pendingComment.media_metadata?.duration_seconds)) && (
                        <span className="tag flicd-mono comment-pending__duration">
                          {Math.round(Number(pendingComment.media_metadata.duration_seconds))}s
                        </span>
                      )}
                    </div>
                  )}
                  <button className="btn icon-btn" type="button" aria-label="Remove attachment" onClick={removeAttachment}>×</button>
                </div>
              )}
              <div className="comment-composer row">
                <input
                  className="input"
                  value={text}
                  onChange={e => setText(e.target.value)}
                  placeholder="Add a comment"
                  disabled={Boolean(pendingComment) || commentSending}
                />
                <button className="btn" type="button" aria-label="Choose GIF" onClick={() => openAttachmentPicker("gif")} disabled={commentSending}>GIF</button>
                <button className="btn icon-btn" type="button" aria-label="Choose video" onClick={() => openAttachmentPicker("video")} disabled={commentSending}><Video size={16} /></button>
                <button className="btn icon-btn" type="button" aria-label={recording ? "Stop voice recording" : "Record voice comment"} onClick={handleVoice} disabled={commentSending}><Mic size={16} /></button>
                <button className="btn btn-primary" aria-label="Send comment" disabled={(!text.trim() && !pendingComment) || commentSending} onClick={sendComment}>
                  {commentSending ? "Sending…" : "Send"}
                </button>
              </div>
            </>
          )}

          {gifPickerOpen && <GifPicker onSelect={handleGifSelect} onClose={() => setGifPickerOpen(false)} />}
          {videoPickerOpen && <VideoCommentPicker onSelect={handleVideoSelect} onClose={() => setVideoPickerOpen(false)} />}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
