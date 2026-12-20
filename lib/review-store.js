// Persistent review storage via Vercel Blob REST API (no SDK dependency).
// Requires BLOB_READ_WRITE_TOKEN env (auto-added when a Blob store is
// connected to the Vercel project). Pending reviews are stored WITHOUT the
// customer's mobile number; approved reviews are served via the API list; blobs stay private.

const API = "https://blob.vercel-storage.com";

export function storageConfigured(env = process.env) {
  return Boolean(env.BLOB_READ_WRITE_TOKEN);
}

function headers(env) {
  return {
    Authorization: "Bearer " + env.BLOB_READ_WRITE_TOKEN,
    "x-api-version": "10"
  };
}

async function blobPut(pathname, obj, env, fetchFn) {
  const res = await fetchFn(API + "/?pathname=" + encodeURIComponent(pathname), {
    method: "PUT",
    headers: {
      ...headers(env),
      "x-vercel-blob-access": "private",
      "x-content-type": "application/json",
      "x-add-random-suffix": "0",
      "x-allow-overwrite": "1",
      "x-cache-control-max-age": "60"
    },
    body: JSON.stringify(obj)
  });
  if (!res.ok) throw new Error("Blob put failed: " + res.status + " " + (await res.text().catch(()=>"")).slice(0,200));
  return res.json();
}

async function blobList(prefix, env, fetchFn) {
  const res = await fetchFn(API + "/?prefix=" + encodeURIComponent(prefix) + "&limit=1000", {
    headers: headers(env)
  });
  if (!res.ok) throw new Error("Blob list failed: " + res.status + " " + (await res.text().catch(()=>"")).slice(0,200));
  const data = await res.json();
  return data.blobs || [];
}

async function blobDelete(urls, env, fetchFn) {
  if (!urls.length) return;
  const res = await fetchFn(API + "/delete", {
    method: "POST",
    headers: { ...headers(env), "Content-Type": "application/json" },
    body: JSON.stringify({ urls })
  });
  if (!res.ok) throw new Error("Blob delete failed: " + res.status + " " + (await res.text().catch(()=>"")).slice(0,200));
}

export function publicReview(r) {
  return {
    reviewId: r.reviewId,
    rating: r.rating,
    name: r.name,
    city: r.city,
    service: r.service,
    route: r.route || "",
    text: r.text,
    approvedAt: r.approvedAt || r.receivedAt || ""
  };
}

export async function savePending(review, env = process.env, fetchFn = fetch) {
  const { mobile, website, ...safe } = review; // mobile never stored
  return blobPut("reviews/pending/" + review.reviewId + ".json",
    { ...safe, status: "pending" }, env, fetchFn);
}

async function findBlob(prefix, reviewId, env, fetchFn) {
  const blobs = await blobList(prefix, env, fetchFn);
  return blobs.find((b) => b.pathname === prefix + reviewId + ".json") || null;
}

export async function decideReview(reviewId, action, env = process.env, fetchFn = fetch) {
  const pending = await findBlob("reviews/pending/", reviewId, env, fetchFn);
  if (!pending) {
    const approved = await findBlob("reviews/approved/", reviewId, env, fetchFn);
    if (approved && action === "approve") return { already: "approved" };
    if (approved && action === "reject") {
      await blobDelete([approved.url], env, fetchFn);
      return { status: "rejected" };
    }
    return { notFound: true };
  }
  if (action === "reject") {
    await blobDelete([pending.url], env, fetchFn);
    return { status: "rejected" };
  }
  const res = await fetchFn(pending.downloadUrl || pending.url, { headers: headers(env) });
  if (!res.ok) throw new Error("Pending review read failed: " + res.status);
  const review = await res.json();
  const approved = { ...publicReview(review), status: "approved", approvedAt: new Date().toISOString() };
  await blobPut("reviews/approved/" + reviewId + ".json", approved, env, fetchFn);
  await blobDelete([pending.url], env, fetchFn);
  return { status: "approved", review: approved };
}

export async function listApproved(env = process.env, fetchFn = fetch) {
  const blobs = await blobList("reviews/approved/", env, fetchFn);
  const reviews = [];
  for (const b of blobs) {
    try {
      const res = await fetchFn(b.downloadUrl || b.url, { headers: headers(env) });
      if (res.ok) reviews.push(publicReview(await res.json()));
    } catch { /* skip unreadable blob */ }
  }
  reviews.sort((a, b) => String(b.approvedAt).localeCompare(String(a.approvedAt)));
  return reviews;
}
