
(function () {
    "use strict";

   
    async function copyURL(url) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            try {
                await navigator.clipboard.writeText(url);
                return true;
            } catch (error) {
               
            }
        }

        try {
            const textarea = document.createElement("textarea");
            textarea.value = url;
            textarea.setAttribute("readonly", "");
            textarea.style.position = "fixed";
            textarea.style.left = "-9999px";

            document.body.appendChild(textarea);
            textarea.select();

            const copied = document.execCommand("copy");
            textarea.remove();

            return copied;
        } catch (error) {
            return false;
        }
    }

    function downloadImage(file) {
        if (!file) return false;

        try {
            const objectURL = URL.createObjectURL(file);
            const link = document.createElement("a");

            link.href = objectURL;
            link.download = file.name || "article-image.jpg";

            document.body.appendChild(link);
            link.click();
            link.remove();

            setTimeout(function () {
                URL.revokeObjectURL(objectURL);
            }, 1000);

            return true;
        } catch (error) {
            return false;
        }
    }

    async function share(details) {
        const data = {
            title: details.title || document.title,
            text: details.text || "",
            url: details.url || window.location.href
        };
        const shareText = [data.text, data.url].filter(Boolean).join("\n");

        if (navigator.share && details.imageFile && navigator.canShare) {
            const imageShareData = {
                title: data.title,
                text: shareText,
                files: [details.imageFile]
            };

            try {
                if (navigator.canShare(imageShareData)) {
                    await navigator.share(imageShareData);
                    return "shared-with-image";
                }
            } catch (error) {
                if (error.name === "AbortError") {
                    return "cancelled";
                }
                console.warn("تعذرت مشاركة صورة الخبر:", error);
            }
        }

        if (navigator.share) {
            try {
                await navigator.share({
                    title: data.title,
                    text: shareText,
                    url: data.url
                });
                return "shared-without-image";
            } catch (error) {
                if (error.name === "AbortError") {
                    return "cancelled";
                }
                console.warn("تعذرت مشاركة الخبر:", error);
            }
        }

        return "unsupported";
    }

    window.MajalatiSharing = {
        share: share,
        copyURL: copyURL,
        downloadImage: downloadImage
    };

    document.addEventListener("DOMContentLoaded", function () {

        const button = document.getElementById("shareArticle");
        const feedback = document.getElementById("shareFeedback");
        const page = document.body.dataset.page || "";

        let itemId = null;

        try {
            const params = new URLSearchParams(window.location.search);
            const id = params.get("id");

            if (id !== null && id !== "") {
                itemId = Number(id);
            }
        } catch (error) {
            itemId = null;
        }

        const items = page === "news-article"
            ? [
                ...(window.MajalatiData?.news || []),
                ...(window.MajalatiData?.articles || [])
            ]
            : (window.MajalatiData?.articles || []);

        const item = items.find(function (entry) {
            return Number(entry.id) === itemId;
        });

        const articleURL = window.location.href;

        const title =
            item?.title ||
            document.querySelector('meta[property="og:title"]')?.content ||
            document.title ||
            "مجلة تي";

        const text =
            item?.excerpt ||
            document.querySelector('meta[property="og:description"]')?.content ||
            "";

        let image = "";

        if (item?.image) {
            try {
                image = new URL(item.image, document.baseURI).href;
            } catch (error) {
                image = "";
            }
        }

        let shareURL = articleURL;
        if (page === "news-article" && item && /^https?:$/.test(window.location.protocol)) {
            const metadataURL = new URL("/share", window.location.origin);
            metadataURL.searchParams.set("id", String(item.id));
            metadataURL.searchParams.set("title", title);
            metadataURL.searchParams.set("description", text);
            if (image) metadataURL.searchParams.set("image", image);
            shareURL = metadataURL.href;
        }

        let imageFile = null;
        let imagePromise = Promise.resolve(null);

        async function prepareImage() {
            if (!image) return null;

            try {
                const response = await fetch(image, {
                    mode: "cors",
                    credentials: "omit"
                });

                if (!response.ok) {
                    throw new Error("Image could not be loaded");
                }

                const blob = await response.blob();
                const mimeType = blob.type || "image/jpeg";

                let extension = "jpg";

                if (mimeType === "image/png") extension = "png";
                else if (mimeType === "image/webp") extension = "webp";
                else if (mimeType === "image/gif") extension = "gif";

                imageFile = new File(
                    [blob],
                    "article-image." + extension,
                    { type: mimeType }
                );

                return imageFile;

            } catch (error) {
                console.warn("تعذر تجهيز صورة المقال:", error);
                imageFile = null;
                return null;
            }
        }

        if (image) {
            if (button) {
                button.disabled = true;
                button.setAttribute("aria-busy", "true");
            }
            if (feedback) feedback.textContent = "جارٍ تجهيز صورة الخبر للمشاركة...";
            imagePromise = prepareImage();
            imagePromise.then(function (file) {
                if (button) {
                    button.disabled = false;
                    button.removeAttribute("aria-busy");
                }
                if (feedback) {
                    feedback.textContent = file
                        ? ""
                        : "تعذر تجهيز الصورة؛ ستُشارك بيانات الخبر فقط.";
                }
            });
        }

        const encodedURL = encodeURIComponent(shareURL);
        const encodedXText = encodeURIComponent(
            title + (text ? "\n" + text : "")
        );

        const encodedWhatsAppText = encodeURIComponent(
            title + (text ? "\n" + text : "") + "\n" + shareURL
        );

        const targets = {
            whatsapp:
                "https://wa.me/?text=" + encodedWhatsAppText,

            facebook:
                "https://www.facebook.com/sharer/sharer.php?u=" + encodedURL,

            x:
                "https://twitter.com/intent/tweet?text=" +
                encodedXText + "&url=" + encodedURL,

            tiktok:
                "https://www.tiktok.com/"
        };

        document.querySelectorAll("[data-share-network]").forEach(function (link) {

            const network = link.dataset.shareNetwork;

            if (network === "native") {
                link.addEventListener("click", async function (event) {
                    event.preventDefault();
                    await handleShare(link);
                });

                return;
            }

            if (network === "tiktok") {
                link.href = targets.tiktok;
                link.target = "_blank";
                link.rel = "noopener noreferrer";

                link.addEventListener("click", async function () {
                    const copied = await copyURL(shareURL);
                    if (feedback) {
                        feedback.textContent = copied
                            ? "نُسخ رابط الخبر؛ الصقه في TikTok للمشاركة."
                            : "تعذر نسخ الرابط. يمكنك نسخه من شريط العنوان.";
                    }
                });

                return;
            }

            if (targets[network]) {
                link.href = targets[network];
                link.target = "_blank";
                link.rel = "noopener noreferrer";
            }
        });

        async function handleShare() {
            try {
                const result = await share({
                    title: title,
                    text: text,
                    url: shareURL,
                    imageFile: imageFile
                });

                const messages = {
                    "shared-with-image": "تمت مشاركة الخبر بعنوانه ووصفه وصورته.",
                    "shared-without-image": "تمت مشاركة العنوان والوصف والرابط؛ لا يدعم الجهاز إرفاق الصورة.",
                    cancelled: "تم إلغاء المشاركة",
                    unsupported: "المتصفح لا يدعم المشاركة المباشرة؛ استخدم أزرار المنصات.",
                    failed: "تعذرت المشاركة"
                };

                if (feedback) feedback.textContent = messages[result] || "تعذرت المشاركة";

            } catch (error) {
                console.warn("Share failed:", error);
                if (feedback) feedback.textContent = "تعذرت المشاركة.";
            }
        }

        if (button) {
            button.addEventListener("click", async function () {
                await handleShare();
            });
        }
    });

})();
