"use client";

import { Suspense, use, useState } from "react";
import { pickBestAsset, resolveWindowsBuild, type Asset, type Platform } from "./pick-asset";
import { usePlatform } from "./use-platform";
import { DownloadButton } from "./download-button";
import { AssetChecksum } from "./asset-checksum";

export function DownloadSection({
  owner,
  repo,
  assets,
  tagName,
  publishedDate,
  checksumsPromise,
}: {
  owner: string;
  repo: string;
  assets: Asset[];
  tagName: string;
  publishedDate: string;
  checksumsPromise: Promise<Record<string, string>>;
}) {
  const detected = usePlatform();
  const [useCuda, setUseCuda] = useState(false);

  if (!detected) {
    return (
      <div className="flex flex-col items-center gap-2">
        <div
          className="h-14 w-56 rounded-xl bg-foreground/[0.08] animate-pulse"
          aria-hidden
        />
        <p className="text-sm text-muted">
          {tagName} &middot; {publishedDate}
        </p>
        <p className="sr-only" role="status" aria-live="polite">
          Detecting platform…
        </p>
        <div
          className="h-4 w-48 rounded bg-foreground/[0.06] animate-pulse"
          aria-hidden
        />
      </div>
    );
  }

  const { platform, arch } = detected;
  const windowsBuild = resolveWindowsBuild(owner, repo, platform);
  const cudaAsset = windowsBuild
    ? pickBestAsset(assets, platform, arch, { windowsBuild: "cuda" })
    : null;
  const primaryAsset = useCuda && cudaAsset
    ? cudaAsset
    : pickBestAsset(assets, platform, arch, { windowsBuild });

  return (
    <div className="flex flex-col items-center gap-2">
      {cudaAsset && (
        <label lang="zh-CN" className="mb-1 inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={useCuda}
            onChange={(event) => setUseCuda(event.target.checked)}
            className="size-4 shrink-0 accent-foreground"
          />
          我为 N 卡用户且想使用本地模型识别字幕
        </label>
      )}
      <DownloadButton
        owner={owner}
        repo={repo}
        platform={platform}
        primaryAsset={primaryAsset}
        buildLabel={cudaAsset && primaryAsset ? (useCuda ? "CUDA" : "CPU") : undefined}
        hasAssets={assets.length > 0}
        tagName={tagName}
      />
      <p className="text-sm text-muted">
        {tagName} &middot; {publishedDate}
      </p>
      {primaryAsset && (
        <Suspense
          fallback={
            <div className="h-4 w-48 rounded bg-foreground/[0.06] animate-pulse" aria-hidden />
          }
        >
          <AssetChecksumSlot
            checksumsPromise={checksumsPromise}
            assetName={primaryAsset.name}
            platform={platform}
          />
        </Suspense>
      )}
    </div>
  );
}

// Isolates the use() suspend to just this row, so the button above never
// waits on checksums - only whichever asset ends up selected needs the map.
function AssetChecksumSlot({
  checksumsPromise,
  assetName,
  platform,
}: {
  checksumsPromise: Promise<Record<string, string>>;
  assetName: string;
  platform: Platform;
}) {
  const checksums = use(checksumsPromise);
  return <AssetChecksum hash={checksums[assetName] ?? null} filename={assetName} platform={platform} />;
}
