
function getApiKey() {
    return localStorage.getItem('GEMINI_API_KEY') || null;
}

function setApiKey(key) {
    if (key && key.trim()) {
        localStorage.setItem('GEMINI_API_KEY', key.trim());
        return true;
    }
    return false;
}

function setApiKeyPrompt() {
    const existingKey = getApiKey();
    const message = existingKey 
        ? `Your AI key is already set. Enter a new key to replace it, or cancel to keep current:\n\nCurrent key: ${existingKey.substring(0, 10)}...\n\nGet a free key from: https://aistudio.google.com/app/apikey\n\n⚠️ Make sure the proxy server is running (npm start) for real AI generation.`
        : 'Enter your Google Gemini API Key:\n\nGet a free key from: https://aistudio.google.com/app/apikey\n\n⚠️ IMPORTANT: Start the proxy server first!\nRun "npm start" in the project folder, then refresh this page.\n\nThis enables real AI-generated designs.';
    
    const key = prompt(message, existingKey || '');
    if (key && key.trim()) {
        if (setApiKey(key)) {
            alert('AI key saved successfully!\n\nMake sure the proxy server is running (npm start) for real AI generation.');
            return true;
        } else {
            alert('Invalid key format. Please try again.');
            return false;
        }
    }
    return false;
}

function checkAndPromptApiKey() {
    const apiKey = getApiKey();
    if (!apiKey) {
        const shouldSet = confirm('No AI key detected. Would you like to set one now for real AI-generated designs?\n\n(You can skip and use demo mode, or set a key later.)');
        if (shouldSet) {
            return setApiKeyPrompt();
        }
    }
    return !!apiKey;
}


async function checkProxyServer() {
    try {
        const response = await fetch('http://localhost:3000/api/health', { 
            method: 'GET',
            signal: AbortSignal.timeout(1000) // 1 second timeout
        });
        return response.ok;
    } catch (error) {
        return false;
    }
}

async function callGeminiAPI(prompt, options = {}) {
    const apiKey = getApiKey();
    
    if (!apiKey) {
        // Fallback to demo mode
        return null;
    }

    // Try proxy server first (if available)
    const useProxy = await checkProxyServer();
    
    try {
        let response;
        
        if (useProxy) {
            // Use proxy server (avoids CORS issues)
            response = await fetch('http://localhost:3000/api/gemini', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    prompt: prompt,
                    apiKey: apiKey,
                    options: options
                })
            });
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'API request failed');
            }
            
            const data = await response.json();
            return data.text;
        } else {
            
            response = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${apiKey}`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        contents: [{
                            parts: [{
                                text: prompt
                            }]
                        }],
                        generationConfig: {
                            temperature: options.temperature || 0.7,
                            topK: 40,
                            topP: 0.95,
                            maxOutputTokens: options.maxTokens || 2048,
                        }
                    })
                }
            );

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error?.message || 'API request failed');
            }

            const data = await response.json();
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
            
            if (!text) {
                throw new Error('No response from API');
            }

            return text;
        }
    } catch (error) {
        console.error('Gemini API Error:', error);
        
        // If CORS error and proxy not available, suggest starting server
        if (error.message.includes('CORS') || error.message.includes('Failed to fetch') || error.name === 'TypeError') {
            if (!useProxy) {
                throw new Error('CORS error: Please start the proxy server. Run "npm start" in the project folder, then refresh this page.');
            }
        }
        
        throw error;
    }
}

// ========== AI DESIGN GENERATOR ==========
async function generateDesignText(prompt) {
    const room = prompt.match(/for a (.+?)\n/i)?.[1] || prompt.match(/for a (.+?)\s/i)?.[1] || "room";
    const style = prompt.match(/in (.+?) style/i)?.[1] || prompt.match(/style[:\s]+(.+?)[\n\s]/i)?.[1] || "modern";
    const size = prompt.match(/of (.+?) size/i)?.[1] || prompt.match(/size[:\s]+(.+?)[\n\s]/i)?.[1] || "standard";
    const notes = prompt.match(/notes?[:\s]+(.+)/i)?.[1] || "";

    // Try Gemini API first
    const apiPrompt = `You are an expert interior designer. Create a detailed interior design plan for a ${room} of ${size} size in ${style} style. ${notes ? `Additional notes: ${notes}` : ''}

Provide a comprehensive design plan including:
1. Layout and spatial arrangement
2. Furniture recommendations (specific items with placement)
3. Color palette (8-10 harmonious colors with hex codes) - include a refined mix of:
   - Primary neutral/base colors (whites, soft grays, warm beiges)
   - Secondary accent colors (muted blues, soft greens, warm earth tones)
   - Subtle accent colors (dusty blues, sage greens, warm terracotta, muted teal, soft coral)
   - Use sophisticated, muted tones that work harmoniously together
   - Avoid overly bright or neon colors - prefer refined, elegant color combinations
4. Lighting plan
5. Decorative elements and accessories
6. Material suggestions
7. Budget considerations
8. Reference image suggestions (3-4 different interior design images that match this style)

Format the response in clear sections with HTML formatting for better readability. Use headings, lists, and color swatches where appropriate. Include multiple color swatches displayed in a grid.`;

    try {
        const apiResult = await callGeminiAPI(apiPrompt, { maxTokens: 4096 });
        if (apiResult) {
            // Ensure the response is properly formatted HTML
            return apiResult;
        }
    } catch (error) {
        console.warn('API call failed, using demo mode:', error);
        // If it's an auth error, don't fall back - let user know
        if (error.message && (error.message.includes('API_KEY') || error.message.includes('key') || error.message.includes('401') || error.message.includes('403'))) {
            throw new Error('Invalid or missing AI key. Please set a valid key in settings.');
        }
    }

    // Fallback to enhanced demo mode
    await new Promise(res => setTimeout(res, 1500));

    const pick = arr => arr[Math.floor(Math.random() * arr.length)];

    const colorPalettes = {
        modern: [
            ["#FFFFFF", "#F5F5F5", "#2C2C2C", "#6B8E9F", "#C4A484", "#8B7D6B", "#D4C5B9", "#A8A8A8", "#E8E0D6", "#4A4A4A"],
            ["#FAFAFA", "#E5E5E5", "#1A1A1A", "#7A9BA8", "#B89A7A", "#9B8D7B", "#C9B9A9", "#9E9E9E", "#E3D8CC", "#3D3D3D"],
            ["#FFFFFF", "#F0F0F0", "#333333", "#5A7A8A", "#D4B494", "#7A6D5B", "#E4D4C4", "#B8B8B8", "#F0E8DC", "#5A5A5A"]
        ],
        minimalist: [
            ["#FFFFFF", "#F8F8F8", "#E0E0E0", "#B0BEC5", "#78909C", "#546E7A", "#37474F", "#263238", "#607D8B", "#90A4AE"],
            ["#FAFAFA", "#F5F5F5", "#EEEEEE", "#CFD8DC", "#90A4AE", "#607D8B", "#455A64", "#37474F", "#78909C", "#B0BEC5"],
            ["#FFFFFF", "#F0F0F0", "#E8E8E8", "#BDBDBD", "#9E9E9E", "#757575", "#616161", "#424242", "#212121", "#9E9E9E"]
        ],
        bohemian: [
            ["#D4A373", "#F2CC8F", "#81B29A", "#3D405B", "#C4A373", "#CCD5AE", "#FAEDCD", "#A67C52", "#9B7A5F", "#B89A6F"],
            ["#C9A882", "#E8C99F", "#7AA88A", "#4A506B", "#B99A73", "#BCC5AE", "#F0DDCD", "#967C42", "#8B6A4F", "#A88A5F"],
            ["#E0B890", "#F5D5A0", "#90B8A0", "#5A6B8F", "#D4B493", "#D4E5C0", "#FFF8E8", "#B4945A", "#AB8A7A", "#C9B590"]
        ],
        scandinavian: [
            ["#FFFFFF", "#F1F1F1", "#C7D2CC", "#9BA4A0", "#748DA6", "#5A6B7D", "#E8E8E8", "#D4D4D4", "#B0C4DE", "#8FA8C7"],
            ["#F7F7F7", "#E3E3E3", "#B7C4CF", "#748DA6", "#5A6B7D", "#4A5568", "#E8EDF2", "#D1D9E3", "#A8B8C8", "#7A8FA3"],
            ["#FFFFFF", "#F5F5F5", "#E0E0E0", "#B0BEC5", "#90A4AE", "#607D8B", "#546E7A", "#CFD8DC", "#B0BEC5", "#90A4AE"],
            ["#FAFAFA", "#F0F0F0", "#E8E8E8", "#C5D5E5", "#A8C4D8", "#7BA7C0", "#5B8FA8", "#E3F2FD", "#BBDEFB", "#90CAF9"]
        ],
        default: [
            ["#EFEFEF", "#DCDCDC", "#BFBFBF", "#8A8A8A", "#6A6A6A", "#4A4A4A", "#E8E8E8", "#D0D0D0", "#B8B8B8", "#989898"],
            ["#F5F5F5", "#E0E0E0", "#CCCCCC", "#999999", "#666666", "#333333", "#F0F0F0", "#D5D5D5", "#BBBBBB", "#AAAAAA"]
        ]
    };

    const furnitureSuggestions = {
        bedroom: ["Queen Bed", "Nightstand (2)", "Dresser", "Desk & Chair", "Wardrobe", "Reading Chair"],
        "living room": ["Sofa (3-seater)", "Coffee Table", "TV Stand", "Accent Chairs (2)", "Bookshelf", "Side Tables"],
        kitchen: ["Dining Table", "Chairs (4-6)", "Kitchen Island", "Storage Cabinets", "Bar Stools"],
        balcony: ["Outdoor Seating Set", "Plant Stands", "Small Table", "Hanging Plants", "Outdoor Rug"]
    };

    const palette = colorPalettes[style.toLowerCase()] || colorPalettes.default;
    const furniture = furnitureSuggestions[room.toLowerCase()] || furnitureSuggestions["living room"];
    const selectedPalette = pick(palette);

    // Reference images for different room types and styles
    const imageRefs = {
        bedroom: {
            modern: [
                "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1631889993954-7b603750de4e?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop"
            ],
            minimalist: [
                "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1554995207-c18c203602cb?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop"
            ],
            bohemian: [
                "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1506439773649-6e0eb8cfb237?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1556912173-3bb406ef7e77?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop"
            ],
            scandinavian: [
                "https://images.unsplash.com/photo-1554995207-c18c203602cb?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop"
            ],
            default: [
                "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop"
            ]
        },
        "living room": {
            modern: [
                "https://images.unsplash.com/photo-1615874959474-d609969a20ed?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1600210491892-03d54c0aaf87?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1556912173-3bb406ef7e77?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop"
            ],
            minimalist: [
                "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1554995207-c18c203602cb?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop"
            ],
            bohemian: [
                "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1506439773649-6e0eb8cfb237?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1556912173-3bb406ef7e77?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop"
            ],
            scandinavian: [
                "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1554995207-c18c203602cb?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop"
            ],
            default: [
                "https://images.unsplash.com/photo-1615874959474-d609969a20ed?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1600210491892-03d54c0aaf87?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1556912173-3bb406ef7e77?w=400&h=300&fit=crop"
            ]
        },
        kitchen: {
            modern: [
                "https://images.unsplash.com/photo-1556912173-3bb406ef7e77?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1600585152915-d208bec867a1?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1556912173-3bb406ef7e77?w=400&h=300&fit=crop"
            ],
            minimalist: [
                "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1554995207-c18c203602cb?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop"
            ],
            bohemian: [
                "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1506439773649-6e0eb8cfb237?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1556912173-3bb406ef7e77?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop"
            ],
            scandinavian: [
                "https://images.unsplash.com/photo-1554995207-c18c203602cb?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop"
            ],
            default: [
                "https://images.unsplash.com/photo-1556912173-3bb406ef7e77?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1600585152915-d208bec867a1?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop"
            ]
        },
        balcony: {
            modern: [
                "https://images.unsplash.com/photo-1505691938895-1758d7feb511?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=400&h=300&fit=crop"
            ],
            minimalist: [
                "https://images.unsplash.com/photo-1505691938895-1758d7feb511?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=400&h=300&fit=crop"
            ],
            bohemian: [
                "https://images.unsplash.com/photo-1505691938895-1758d7feb511?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=400&h=300&fit=crop"
            ],
            scandinavian: [
                "https://images.unsplash.com/photo-1505691938895-1758d7feb511?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=400&h=300&fit=crop"
            ],
            default: [
                "https://images.unsplash.com/photo-1505691938895-1758d7feb511?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop",
                "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=400&h=300&fit=crop"
            ]
        }
    };

    // Normalize room name for matching - ensure exact room type matching
    const roomLower = room.toLowerCase().trim();
    const styleLower = style.toLowerCase().trim();
    
    // Map common variations to our exact keys
    const roomMap = {
        'bedroom': 'bedroom',
        'bed room': 'bedroom',
        'bed': 'bedroom',
        'living room': 'living room',
        'livingroom': 'living room',
        'living': 'living room',
        'lounge': 'living room',
        'kitchen': 'kitchen',
        'balcony': 'balcony',
        'patio': 'balcony',
        'terrace': 'balcony',
        'outdoor': 'balcony'
    };
    
    const normalizedRoom = roomMap[roomLower] || roomLower;
    
    // Get images - STRICT matching: only show images for the exact room type selected
    let images = null;
    
    // First, check if we have this exact room type
    if (imageRefs[normalizedRoom]) {
        // Try style-specific images first
        if (imageRefs[normalizedRoom][styleLower]) {
            images = imageRefs[normalizedRoom][styleLower];
        } 
        // Then try default for this room type
        else if (imageRefs[normalizedRoom].default) {
            images = imageRefs[normalizedRoom].default;
        }
    }
    
    // If no images found for this room, log and use empty array (don't show wrong room images)
    if (!images || images.length === 0) {
        console.warn(`No images found for room: ${normalizedRoom}, style: ${styleLower}`);
        // Use empty array instead of wrong room images
        images = [];
    }

    return `
<h3 style="font-size:16px;margin-bottom:12px">AI-Generated Interior Design Plan</h3>

<div style="font-size:13px;margin-bottom:12px">
<b>Room Type:</b> ${room}<br>
<b>Design Style:</b> ${style}<br>
<b>Size:</b> ${size}<br>
${notes ? `<b>Notes:</b> ${notes}<br>` : ''}
</div>

<b style="font-size:14px">Layout & Spatial Arrangement:</b>
<ul style="font-size:13px;margin:8px 0">
<li>Optimized spatial flow with functional zoning for ${room.toLowerCase()}</li>
<li>Balanced arrangement ensuring comfortable movement and accessibility</li>
<li>Strategic placement of focal points to create visual interest</li>
<li>Efficient use of space maximizing both functionality and aesthetics</li>
</ul>

<b style="font-size:14px">Furniture Recommendations:</b>
<ul style="font-size:13px;margin:8px 0">
${furniture.map(item => `<li>${item}</li>`).join('')}
</ul>

<b style="font-size:14px">Color Palette (${selectedPalette.length} Colors):</b>
<div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(48px, 1fr));gap:10px;margin:10px 0;max-width:600px;">
${selectedPalette.map((c, i) => 
    `<div style="width:48px;height:48px;border-radius:8px;background:${c};border:2px solid rgba(0,0,0,0.1);display:flex;align-items:center;justify-content:center;color:${parseInt(c.replace('#',''),16) > 0x888888 ? 'white' : 'black'};font-weight:700;font-size:9px;box-shadow:0 3px 8px rgba(0,0,0,0.1);cursor:pointer;transition:var(--transition);position:relative;" onmouseover="this.style.transform='scale(1.15)';this.style.zIndex='10'" onmouseout="this.style.transform='scale(1)';this.style.zIndex='1'" title="${c}">
        <div style="position:absolute;bottom:2px;left:2px;right:2px;text-align:center;font-size:8px;background:rgba(0,0,0,0.3);color:white;padding:1px;border-radius:3px">${c}</div>
    </div>`
).join('')}
</div>
<div style="font-size:11px;color:var(--muted);margin-top:4px">Click any color to copy its hex code</div>

<b style="font-size:14px">Lighting Plan:</b>
<ul style="font-size:13px;margin:8px 0">
<li>Warm ambient lighting (2700K-3000K) for comfort and coziness</li>
<li>Task lighting for functional areas (desk, reading nooks)</li>
<li>Accent lighting to highlight decorative elements and artwork</li>
<li>Natural light optimization with appropriate window treatments</li>
</ul>

<b style="font-size:14px">Decorative Elements:</b>
<ul style="font-size:13px;margin:8px 0">
<li>Textured throw pillows and blankets</li>
<li>Wall art and framed photographs</li>
<li>Indoor plants for natural ambiance</li>
<li>Decorative rugs and curtains</li>
<li>Mirrors to enhance space perception</li>
</ul>

<b style="font-size:14px">Material Suggestions:</b>
<ul style="font-size:13px;margin:8px 0">
<li>Natural wood finishes for warmth</li>
<li>Soft textiles (cotton, linen, wool)</li>
<li>Metal accents (brass, chrome, or matte black)</li>
<li>Quality upholstery fabrics</li>
</ul>

${images && images.length > 0 ? `
<b style="font-size:14px">Reference Images:</b>
<div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(180px, 1fr));gap:12px;margin:12px 0;">
${images.map((img, idx) => 
    `<div style="position:relative;border-radius:8px;overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,0.1);transition:var(--transition);cursor:pointer;" onmouseover="this.style.transform='translateY(-4px)';this.style.boxShadow='0 6px 16px rgba(0,0,0,0.15)'" onmouseout="this.style.transform='translateY(0)';this.style.boxShadow='0 4px 12px rgba(0,0,0,0.1)'">
        <img src="${img}" style="width:100%;height:200px;object-fit:cover;display:block;" alt="${style} ${room} design ${idx + 1}" loading="lazy" />
        <div style="position:absolute;bottom:0;left:0;right:0;background:linear-gradient(to top, rgba(0,0,0,0.6), transparent);padding:8px;color:white;font-size:11px;font-weight:600">${style} ${room}</div>
    </div>`
).join('')}
</div>
<div style="font-size:11px;color:var(--muted);margin-top:4px">Reference images for ${style} ${room.toLowerCase()} design inspiration</div>
` : ''}

<p style="margin-top:12px;padding:10px;background:#f0f7ff;border-radius:6px;border-left:3px solid #4A90E2;font-size:12px">
<b>Design Generated:</b> This plan is tailored for your ${room} in ${style} style. Adjust furniture and colors based on your preferences and available space.
</p>
`;
}

// ========== BUDGET ESTIMATOR ==========
async function geminiEstimate(items) {
    const itemsList = items.map(it => `${it.qty}x ${it.name}`).join(', ');
    const prompt = `Estimate the cost in INR (Indian Rupees) for the following interior design items:
${itemsList}

Provide a detailed breakdown with:
1. Individual item costs
2. Total cost
3. Cost range (low to high)
4. Quality tier suggestions (budget, mid-range, premium)

Format as JSON with this structure:
{
  "items": [{"name": "...", "qty": 1, "unitPrice": 10000, "totalPrice": 10000, "range": {"low": 8000, "high": 15000}}],
  "subtotal": 50000,
  "tax": 9000,
  "total": 59000,
  "range": {"low": 45000, "high": 75000},
  "suggestions": "..."
}`;

    try {
        const apiResult = await callGeminiAPI(prompt, { temperature: 0.3, maxTokens: 2048 });
        if (apiResult) {
            // Try to parse JSON from response
            const jsonMatch = apiResult.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                try {
                    const parsed = JSON.parse(jsonMatch[0]);
                    return { raw: apiResult, parsed };
                } catch (e) {
                    return { raw: apiResult, parsed: null };
                }
            }
            return { raw: apiResult, parsed: null };
        }
    } catch (error) {
        console.warn('API call failed, using demo mode:', error);
        // If it's an auth error, don't fall back silently
        if (error.message && (error.message.includes('API_KEY') || error.message.includes('key') || error.message.includes('401') || error.message.includes('403'))) {
            throw new Error('Invalid or missing AI key. Please set a valid key in settings.');
        }
    }

    // Fallback demo mode
    await new Promise(res => setTimeout(res, 1000));

    const priceRanges = {
        sofa: { low: 25000, high: 150000, mid: 60000 },
        table: { low: 5000, high: 50000, mid: 15000 },
        chair: { low: 2000, high: 25000, mid: 6000 },
        bed: { low: 15000, high: 100000, mid: 40000 },
        wardrobe: { low: 20000, high: 120000, mid: 50000 },
        desk: { low: 8000, high: 60000, mid: 20000 },
        default: { low: 5000, high: 30000, mid: 12000 }
    };

    const estimateItems = items.map(it => {
        const key = Object.keys(priceRanges).find(k => it.name.toLowerCase().includes(k)) || 'default';
        const range = priceRanges[key];
        const unitPrice = range.mid;
        const totalPrice = unitPrice * it.qty;
        return {
            name: it.name,
            qty: it.qty,
            unitPrice,
            totalPrice,
            range: { low: range.low * it.qty, high: range.high * it.qty }
        };
    });

    const subtotal = estimateItems.reduce((sum, it) => sum + it.totalPrice, 0);
    const tax = Math.round(subtotal * 0.18);
    const total = subtotal + tax;
    const lowTotal = estimateItems.reduce((sum, it) => sum + it.range.low, 0);
    const highTotal = estimateItems.reduce((sum, it) => sum + it.range.high, 0);

    return {
        raw: `Budget Estimate:\n\nItems:\n${estimateItems.map(it => `- ${it.qty}x ${it.name}: ₹${it.totalPrice.toLocaleString('en-IN')} (Range: ₹${it.range.low.toLocaleString('en-IN')} - ₹${it.range.high.toLocaleString('en-IN')})`).join('\n')}\n\nSubtotal: ₹${subtotal.toLocaleString('en-IN')}\nTax (18%): ₹${tax.toLocaleString('en-IN')}\nTotal: ₹${total.toLocaleString('en-IN')}\n\nEstimated Range: ₹${lowTotal.toLocaleString('en-IN')} - ₹${highTotal.toLocaleString('en-IN')}`,
        parsed: {
            items: estimateItems,
            subtotal,
            tax,
            total,
            range: { low: lowTotal, high: highTotal },
            suggestions: "Consider mid-range quality for best value. Premium options available for higher budgets."
        }
    };
}

// ========== IMAGE GENERATION (Demo Mode) ==========
async function geminiGenerateImage(prompt) {
    // Note: Gemini doesn't have image generation yet, so we use placeholder service
    // In production, you'd use Imagen API or similar
    
    try {
        // Try to use a placeholder image service that generates based on prompt
        // Using Unsplash Source API for demo
        const searchTerm = encodeURIComponent(prompt.split(',')[0].trim());
        const url = `https://source.unsplash.com/800x600/?${searchTerm},interior,design`;
        
        // Return a more relevant placeholder
        return url;
    } catch (error) {
        console.error('Image generation error:', error);
        // Fallback to a static placeholder
        return 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=800&h=600&fit=crop';
    }
}

// ========== COLOR PALETTE GENERATOR ==========
async function generatePalette(style, roomType) {
    const prompt = `Generate a harmonious and refined color palette for ${roomType} interior design in ${style} style. 
Provide 8-10 sophisticated colors in hex format that work well together. Include a refined mix:
- Primary neutral/base colors (whites, soft grays, warm beiges) - 2-3 colors
- Secondary accent colors (muted blues, soft greens, warm earth tones) - 2-3 colors  
- Subtle accent colors (dusty blues, sage greens, warm terracotta, muted teal, soft coral) - 3-4 colors
- Use sophisticated, muted tones that create visual interest without being overwhelming
- Avoid overly bright or neon colors - prefer refined, elegant color combinations

Format as JSON:
{
  "colors": ["#hex1", "#hex2", ...],
  "names": ["Color Name 1", "Color Name 2", ...],
  "usage": ["Primary", "Secondary", ...]
}`;

    try {
        const apiResult = await callGeminiAPI(prompt, { temperature: 0.8 });
        if (apiResult) {
            const jsonMatch = apiResult.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                try {
                    return JSON.parse(jsonMatch[0]);
                } catch (e) {
                    // Parse colors from text
                    const colorMatches = apiResult.match(/#[0-9A-Fa-f]{6}/g);
                    if (colorMatches) {
                        return {
                            colors: colorMatches.slice(0, 10),
                            names: colorMatches.map((_, i) => `Color ${i + 1}`),
                            usage: ['Primary', 'Secondary', 'Accent', 'Accent', 'Accent', 'Accent', 'Accent', 'Accent', 'Accent', 'Accent']
                        };
                    }
                }
            }
        }
    } catch (error) {
        console.warn('API call failed, using demo mode:', error);
        // If it's an auth error, don't fall back silently
        if (error.message && (error.message.includes('API_KEY') || error.message.includes('key') || error.message.includes('401') || error.message.includes('403'))) {
            throw new Error('Invalid or missing AI key. Please set a valid key in settings.');
        }
    }

    // Fallback demo mode
    await new Promise(res => setTimeout(res, 800));

    const palettes = {
        modern: {
            colors: ["#FFFFFF", "#F5F5F5", "#2C2C2C", "#6B8E9F", "#C4A484", "#8B7D6B", "#D4C5B9", "#A8A8A8", "#E8E0D6", "#4A4A4A"],
            names: ["Pure White", "Off White", "Charcoal", "Dusty Blue", "Warm Beige", "Taupe", "Soft Beige", "Medium Gray", "Cream", "Dark Gray"],
            usage: ["Primary", "Secondary", "Accent", "Accent", "Accent", "Accent", "Accent", "Accent", "Accent", "Accent"]
        },
        minimalist: {
            colors: ["#FFFFFF", "#F8F8F8", "#E0E0E0", "#B0BEC5", "#78909C", "#546E7A", "#37474F", "#263238", "#607D8B", "#90A4AE"],
            names: ["Pure White", "Off White", "Light Gray", "Blue Gray", "Slate Blue", "Dark Slate", "Charcoal", "Deep Charcoal", "Medium Blue Gray", "Light Blue Gray"],
            usage: ["Primary", "Secondary", "Accent", "Accent", "Accent", "Accent", "Accent", "Accent", "Accent", "Accent"]
        },
        bohemian: {
            colors: ["#D4A373", "#F2CC8F", "#81B29A", "#3D405B", "#C4A373", "#CCD5AE", "#FAEDCD", "#A67C52", "#9B7A5F", "#B89A6F"],
            names: ["Warm Tan", "Cream", "Sage Green", "Navy", "Muted Tan", "Sage", "Light Cream", "Muted Brown", "Earthy Brown", "Golden Beige"],
            usage: ["Primary", "Secondary", "Accent", "Accent", "Accent", "Accent", "Accent", "Accent", "Accent", "Accent"]
        },
        scandinavian: {
            colors: ["#FFFFFF", "#F1F1F1", "#C7D2CC", "#9BA4A0", "#748DA6", "#5A6B7D", "#E8E8E8", "#D4D4D4", "#B0C4DE", "#8FA8C7"],
            names: ["White", "Light Gray", "Sage", "Stone", "Blue Gray", "Slate", "Pale Gray", "Medium Light Gray", "Light Blue", "Medium Blue"],
            usage: ["Primary", "Secondary", "Accent", "Accent", "Accent", "Accent", "Accent", "Accent", "Accent", "Accent"]
        }
    };

    return palettes[style.toLowerCase()] || palettes.modern;
}

// ========== PROJECT MANAGEMENT ==========
function saveLocal(project) {
    const all = JSON.parse(localStorage.getItem("ai_projects") || "{}");
    const name = project.name || `Project_${Date.now()}`;
    all[name] = {
        ...project,
        savedAt: new Date().toISOString()
    };
    localStorage.setItem("ai_projects", JSON.stringify(all));
    return name;
}

function loadLocal(name) {
    const all = JSON.parse(localStorage.getItem("ai_projects") || "{}");
    return all[name];
}

function listLocal() {
    return JSON.parse(localStorage.getItem("ai_projects") || "{}");
}

function deleteProject(name) {
    const all = JSON.parse(localStorage.getItem("ai_projects") || "{}");
    delete all[name];
    localStorage.setItem("ai_projects", JSON.stringify(all));
}

// ========== AI KIT OBJECT (for backward compatibility) ==========
window.aiKit = {
    geminiEstimate,
    geminiGenerateImage,
    generatePalette,
    loadAllProjects: listLocal,
    deleteProject
};

// ========== GLOBAL EXPORTS ==========
window.setApiKeyPrompt = setApiKeyPrompt;
window.checkAndPromptApiKey = checkAndPromptApiKey;
window.generateDesignText = generateDesignText;
window.saveLocal = saveLocal;
window.loadLocal = loadLocal;
window.listLocal = listLocal;
window.getApiKey = getApiKey;
window.setApiKey = setApiKey;
window.generatePalette = generatePalette;
