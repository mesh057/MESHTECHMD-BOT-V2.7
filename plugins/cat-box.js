// ============================================
// 🌸 CATBOX UPLOADER - MESH TECH MD
// 👑 Developer: MESH TECH MD
// 🔥 Upload media to Catbox.moe
// ============================================

const { mishu } = require('../mishu');
const { sendInteractiveMessage } = require('gifted-btns');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const FormData = require('form-data');
const config = require('../settings');

// ============================================
// 📌 API BASE URL
// ============================================
const API_BASE = 'https://apis.davidcyriltech.my.id/uploader/catbox';
const LITTERBOX_API = 'https://litterbox.catbox.moe/resources/internals/api.php';

/**
 * Upload a buffer to a public host. Tries the aggregator API first, then
 * falls back to Litterbox (the temporary Catbox host, 72h retention) so
 * the command keeps working when the first endpoint is down.
 */
async function uploadMedia(buffer, fileName, mimeType) {
    try {
        const form = new FormData();
        form.append('file', buffer, { filename: fileName, contentType: mimeType });
        const { data } = await axios.post(API_BASE, form, {
            headers: { ...form.getHeaders(), 'Accept': 'application/json' },
            timeout: 60000
        });
        if (data?.success && data?.url) {
            return { url: data.url, provider: data.provider || 'catbox.moe' };
        }
        console.error('[Upload] Primary host rejected upload:', data?.message || 'unknown error');
    } catch (error) {
        console.error('[Upload] Primary host failed:', error.message);
    }

    const form = new FormData();
    form.append('reqtype', 'fileupload');
    form.append('time', '72h');
    form.append('fileToUpload', buffer, { filename: fileName, contentType: mimeType });
    const { data } = await axios.post(LITTERBOX_API, form, {
        headers: form.getHeaders(),
        timeout: 60000,
        responseType: 'text'
    });
    const url = String(data || '').trim();
    if (/^https?:\/\/\S+$/.test(url)) {
        return { url, provider: 'litterbox.catbox.moe (72h)' };
    }
    throw new Error(`Upload failed: ${url.slice(0, 80) || 'no response'}`);
}

// ============================================
// 🎀 GIRL STYLE HELPERS
// ============================================

function girlBox(title, rows) {
    const body = rows.map(([emoji, label, value]) => 
        `│  ✿ ${emoji} ${label}: ${value || ''}`
    ).join('\n');
    return `
╭────────────────────◇
│  ✿ ${title} ✿
│  ✌︎㋡━━━━━━━━━✌︎㋡
${body}
╰────────────────────○

> 🦋⃟ MESH TECH MD 🦋⃟‌💙`;
}

// ============================================
// 📤 UPLOAD TO CATBOX COMMAND
// ============================================

mishu({
    pattern: "upload",
    alias: ["catbox", "url", "uploadfile", "uploadmedia", "tohost"],
    desc: "🌸 Upload media to Catbox.moe",
    category: "utility",
    react: "📤",
    filename: __filename
}, async (mishu, mek, m, { 
    from, 
    reply, 
    isReply, 
    quoted, 
    repliedType, 
    sender,
    text 
}) => {
    try {
        // ── Check if replying ──
        if (!isReply || !quoted) {
            return reply(girlBox('📤 CATBOX UPLOADER', [
                ['📌', 'Usage', '.upload (reply to media)'],
                ['📌', 'With Name', '.upload filename.jpg'],
                ['💖', 'Supports', 'Images, Videos, Audio, Documents'],
                ['📤', 'Host', 'catbox.moe'],
                ['👑', 'By', 'MESH TECH MD']
            ]));
        }

        // ── Get quoted message ──
        const quotedMsg = quoted.msg || quoted;
        
        // ── Check media type ──
        const isImage = repliedType === 'image' || 
                        quotedMsg?.mimetype?.includes('image') ||
                        quotedMsg?.imageMessage;

        const isVideo = repliedType === 'video' || 
                        quotedMsg?.mimetype?.includes('video') ||
                        quotedMsg?.videoMessage;

        const isAudio = repliedType === 'audio' || 
                        quotedMsg?.mimetype?.includes('audio') ||
                        quotedMsg?.audioMessage;

        const isDocument = repliedType === 'document' || 
                           quotedMsg?.mimetype?.includes('application') ||
                           quotedMsg?.documentMessage;

        const isSticker = repliedType === 'sticker' || 
                          quotedMsg?.mimetype?.includes('webp') ||
                          quotedMsg?.stickerMessage;

        if (!isImage && !isVideo && !isAudio && !isDocument && !isSticker) {
            return reply(`🌸 Please reply to an image, video, audio, document, or sticker! 💕`);
        }

        // ── Get filename ──
        let fileName = text || 'upload';
        if (!path.extname(fileName)) {
            // Add extension based on type
            if (isImage) fileName += '.jpg';
            else if (isVideo) fileName += '.mp4';
            else if (isAudio) fileName += '.mp3';
            else if (isDocument) fileName += '.pdf';
            else if (isSticker) fileName += '.webp';
        }

        // ── Loading Reaction ──
        await mishu.sendMessage(from, { react: { text: '⏳', key: mek.key } });

        // ── Download media ──
        let buffer = null;
        let mimeType = '';

        try {
            if (typeof quoted.download === 'function') {
                buffer = await quoted.download();
            } else if (mek.quoted && typeof mek.quoted.download === 'function') {
                buffer = await mek.quoted.download();
            }

            // Get mime type
            if (quotedMsg?.mimetype) {
                mimeType = quotedMsg.mimetype;
            } else if (isImage) {
                mimeType = 'image/jpeg';
            } else if (isVideo) {
                mimeType = 'video/mp4';
            } else if (isAudio) {
                mimeType = 'audio/mpeg';
            } else if (isDocument) {
                mimeType = 'application/octet-stream';
            } else if (isSticker) {
                mimeType = 'image/webp';
            }

        } catch (e) {
            console.error('[Upload] Download error:', e.message);
            return reply(`🌸 Failed to download media: ${e.message} 💕`);
        }

        if (!buffer || buffer.length === 0) {
            return reply(`🌸 Failed to download media! 💕`);
        }

        // ── Send waiting message ──
        const waitMsg = await reply(girlBox('📤 UPLOADING', [
            ['📁', 'File', fileName],
            ['📦', 'Size', `${(buffer.length / 1024).toFixed(2)} KB`],
            ['📤', 'Host', 'catbox.moe'],
            ['⏳', 'Status', 'Uploading...']
        ]));

        // ── Upload to Catbox ──
        try {
            const upload = await uploadMedia(buffer, fileName, mimeType);
            const uploadUrl = upload.url;

            // ── Send success with buttons ──
            const caption = girlBox('📤 UPLOAD SUCCESSFUL', [
                ['✅', 'Status', 'Uploaded successfully'],
                ['📁', 'File', fileName],
                ['📦', 'Size', `${(buffer.length / 1024).toFixed(2)} KB`],
                ['📤', 'Host', upload.provider],
                ['🔗', 'URL', uploadUrl]
            ]);

            await sendInteractiveMessage(mishu, from, {
                text: caption,
                footer: `💖 ${config.BOT_NAME || 'MESH TECH MD'}`,
                interactiveButtons: [
                    {
                        name: 'cta_copy',
                        buttonParamsJson: JSON.stringify({
                            display_text: '📋 Copy URL',
                            copy_code: uploadUrl
                        })
                    },
                    {
                        name: 'cta_url',
                        buttonParamsJson: JSON.stringify({
                            display_text: '🌐 Open Link',
                            url: uploadUrl
                        })
                    },
                    {
                        name: 'quick_reply',
                        buttonParamsJson: JSON.stringify({
                            display_text: '🔄 Upload Again',
                            id: `.upload ${fileName}`
                        })
                    }
                ]
            });

            // ── Update wait message ──
            try {
                await mishu.sendMessage(from, {
                    text: girlBox('📤 UPLOAD COMPLETE', [
                        ['✅', 'Status', 'Done!'],
                        ['🔗', 'URL', uploadUrl.length > 30 ? uploadUrl.substring(0, 30) + '...' : uploadUrl],
                        ['📤', 'Host', upload.provider]
                    ]),
                    edit: waitMsg.key
                });
            } catch (e) {}

            await mishu.sendMessage(from, { react: { text: '💖', key: mek.key } });

        } catch (uploadError) {
            console.error('[Upload] Upload error:', uploadError.message);
            
            if (uploadError.response?.status === 413) {
                return reply(`🌸 File too large! Max size limit exceeded. 💕`);
            } else if (uploadError.code === 'ECONNABORTED') {
                return reply(`🌸 Upload timeout! Please try again. 💕`);
            } else {
                return reply(`🌸 Upload failed: ${uploadError.message} 💕`);
            }
        }

    } catch (error) {
        console.error('🌸 Upload Error:', error);
        reply(`🌸 Error: ${error.message} 💕`);
        await mishu.sendMessage(from, { react: { text: '❌', key: mek.key } });
    }
});

// ============================================
// 📤 UPLOAD BY URL COMMAND
// ============================================

mishu({
    pattern: "uploadurl",
    alias: ["uploadfromurl", "urlupload", "uploadlink"],
    desc: "🌸 Upload file from URL to Catbox",
    category: "utility",
    react: "🔗",
    filename: __filename
}, async (mishu, mek, m, { from, text, reply, sender }) => {
    try {
        if (!text) {
            return reply(girlBox('🔗 UPLOAD FROM URL', [
                ['📌', 'Usage', '.uploadurl <file_url>'],
                ['💖', 'Example', '.uploadurl https://example.com/image.jpg'],
                ['💖', 'Example 2', '.uploadurl https://example.com/video.mp4'],
                ['📤', 'Host', 'catbox.moe']
            ]));
        }

        // ── Validate URL ──
        const url = text.trim();
        if (!url.match(/^https?:\/\/.+/i)) {
            return reply(`🌸 Invalid URL! Please provide a valid file URL. 💕`);
        }

        // ── Loading ──
        await mishu.sendMessage(from, { react: { text: '⏳', key: mek.key } });

        // ── Download file from URL ──
        const fileResponse = await axios({
            method: 'get',
            url: url,
            responseType: 'arraybuffer',
            timeout: 60000
        });

        const buffer = Buffer.from(fileResponse.data);
        const fileName = path.basename(url) || 'upload_file';
        const mimeType = fileResponse.headers['content-type'] || 'application/octet-stream';

        // ── Send waiting ──
        await reply(girlBox('📤 UPLOADING FROM URL', [
            ['🔗', 'Source', url.length > 40 ? url.substring(0, 40) + '...' : url],
            ['📦', 'Size', `${(buffer.length / 1024).toFixed(2)} KB`],
            ['⏳', 'Status', 'Uploading...']
        ]));

        // ── Upload to Catbox ──
        const upload = await uploadMedia(buffer, fileName, mimeType);
        const uploadUrl = upload.url;

        // ── Send success ──
        await sendInteractiveMessage(mishu, from, {
            text: girlBox('📤 UPLOAD SUCCESSFUL', [
                ['✅', 'Status', 'Uploaded successfully'],
                ['🔗', 'URL', uploadUrl],
                ['📤', 'Host', upload.provider]
            ]),
            footer: `💖 ${config.BOT_NAME || 'MESH TECH MD'}`,
            interactiveButtons: [
                {
                    name: 'cta_copy',
                    buttonParamsJson: JSON.stringify({
                        display_text: '📋 Copy URL',
                        copy_code: uploadUrl
                    })
                },
                {
                    name: 'cta_url',
                    buttonParamsJson: JSON.stringify({
                        display_text: '🌐 Open Link',
                        url: uploadUrl
                    })
                }
            ]
        });

        await mishu.sendMessage(from, { react: { text: '💖', key: mek.key } });

    } catch (error) {
        console.error('🌸 UploadURL Error:', error);
        
        if (error.code === 'ECONNABORTED') {
            reply(`🌸 Download timeout! Please try again. 💕`);
        } else if (error.response?.status === 404) {
            reply(`🌸 File not found at the provided URL! 💕`);
        } else {
            reply(`🌸 Error: ${error.message} 💕`);
        }
        
        await mishu.sendMessage(from, { react: { text: '❌', key: mek.key } });
    }
});

console.log('🌸 CATBOX UPLOADER plugin loaded! 💖');

module.exports = { uploadMedia };
