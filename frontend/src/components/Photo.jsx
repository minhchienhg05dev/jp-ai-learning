// Ảnh chụp tải theo kích thước màn hình (srcset), hiện mờ dần khi tải xong.
// Lỗi mạng hoặc đang ngoại tuyến thì chỉ còn nền xám, bố cục không bị xô lệch.
// Khung ngoài không tự đặt position: truyền "relative" hoặc "absolute inset-0" qua className khi cần.
import { useEffect, useRef, useState } from "react";
import { photoSrcSet, photoUrl } from "../lib/photos";

export default function Photo({ id, alt = "", sizes = "100vw", className = "", priority = false, position, placeholder = true }) {
  const [state, setState] = useState("loading");
  const ref = useRef(null);

  // Ảnh đã có sẵn trong bộ nhớ đệm có thể tải xong trước khi React gắn onLoad
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth > 0) setState("ok");
  }, [id]);

  return (
    <div className={`overflow-hidden ${placeholder ? "bg-surface-2" : ""} ${className}`}>
      {state !== "error" && (
        <img
          ref={ref}
          src={photoUrl(id, 800)}
          srcSet={photoSrcSet(id)}
          sizes={sizes}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          onLoad={() => setState("ok")}
          onError={() => setState("error")}
          style={position ? { objectPosition: position } : undefined}
          className={`h-full w-full object-cover transition-opacity duration-300 ease-out motion-reduce:transition-none ${state === "ok" ? "opacity-100" : "opacity-0"}`}
        />
      )}
    </div>
  );
}
