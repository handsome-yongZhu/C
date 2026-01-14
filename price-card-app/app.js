// Gemini API Configuration
const GEMINI_API_KEY = 'AIzaSyBz-idoeR1ThZ8NdOnmNS85iubUbJX29JE';
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

// Chart instance
let priceChart = null;

// DOM Elements
const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');
const priceQuery = document.getElementById('price-query');
const generateBtn = document.getElementById('generate-btn');
const quickTags = document.querySelectorAll('.tag');
const loadingState = document.getElementById('loading-state');
const defaultState = document.getElementById('default-state');
const priceCard = document.getElementById('price-card');

// Tab Switching
tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const targetTab = btn.dataset.tab;
        
        // Update active button
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        // Update active content
        tabContents.forEach(content => {
            content.classList.remove('active');
            if (content.id === `${targetTab}-tab`) {
                content.classList.add('active');
            }
        });
    });
});

// Quick Tags Click Handler
quickTags.forEach(tag => {
    tag.addEventListener('click', () => {
        const query = tag.dataset.query;
        priceQuery.value = query;
        generatePriceCard(query);
    });
});

// Generate Button Click Handler
generateBtn.addEventListener('click', () => {
    const query = priceQuery.value.trim();
    if (query) {
        generatePriceCard(query);
    }
});

// Enter Key Handler
priceQuery.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        const query = priceQuery.value.trim();
        if (query) {
            generatePriceCard(query);
        }
    }
});

// Generate Price Card with Gemini AI
async function generatePriceCard(query) {
    showLoading();
    
    try {
        const prompt = createPrompt(query);
        const response = await callGeminiAPI(prompt);
        const cardData = parseGeminiResponse(response);
        
        if (cardData) {
            renderCard(cardData);
        } else {
            showError('无法解析 AI 响应，请重试');
        }
    } catch (error) {
        console.error('Error generating card:', error);
        showError('生成失败：' + (error.message || '请检查网络连接'));
    }
}

// Create Prompt for Gemini
function createPrompt(query) {
    const today = new Date().toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    
    return `你是一个金融数据分析专家。用户查询：${query}

请生成一个金价/股价走势卡片的数据，必须严格按照以下JSON格式返回，不要添加任何其他文字：

{
    "title": "卡片标题（如：今日黄金价格走势）",
    "subtitle": "${today}",
    "badge": "数据标签（如：实时行情、日内走势等）",
    "currentPrice": "当前价格（带单位，如：2045.50 美元/盎司 或 3250.00 人民币/克）",
    "priceChange": "涨跌幅（如：+1.25% 或 -0.85%）",
    "priceHigh": "今日最高价（带单位）",
    "priceLow": "今日最低价（带单位）",
    "chartData": [数字数组，表示价格走势，7-12个数据点，模拟当天的价格波动],
    "chartLabels": [时间标签数组，如 ["09:00", "10:00", "11:00", ...]],
    "analysis": "详细的走势分析（100-150字），包含：1.当前走势描述 2.影响因素 3.后市展望"
}

注意：
1. 只返回JSON，不要有任何其他说明文字
2. chartData 必须是纯数字数组
3. priceChange 如果是上涨用+开头，下跌用-开头
4. 分析内容要专业、有洞察力`;
}

// Call Gemini API
async function callGeminiAPI(prompt) {
    const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            contents: [{
                parts: [{
                    text: prompt
                }]
            }],
            generationConfig: {
                temperature: 0.7,
                topK: 40,
                topP: 0.95,
                maxOutputTokens: 1024
            }
        })
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || `API 请求失败: ${response.status}`);
    }

    const data = await response.json();
    return data;
}

// Parse Gemini Response
function parseGeminiResponse(response) {
    try {
        const text = response.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) {
            console.error('No text in response:', response);
            return null;
        }

        // Extract JSON from the response
        let jsonStr = text;
        
        // Try to find JSON in the text
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            jsonStr = jsonMatch[0];
        }

        const data = JSON.parse(jsonStr);
        
        // Validate required fields
        if (!data.title || !data.chartData || !data.analysis) {
            console.error('Missing required fields:', data);
            return null;
        }

        return data;
    } catch (error) {
        console.error('Error parsing response:', error);
        return null;
    }
}

// Render Card with Data
function renderCard(data) {
    // Update card elements
    document.getElementById('card-badge').textContent = data.badge || '实时数据';
    document.getElementById('card-title').textContent = data.title;
    document.getElementById('card-subtitle').textContent = data.subtitle;
    document.getElementById('current-price').textContent = data.currentPrice;
    
    // Update price change with color
    const priceChangeEl = document.getElementById('price-change');
    priceChangeEl.textContent = data.priceChange;
    priceChangeEl.classList.remove('positive', 'negative');
    if (data.priceChange.startsWith('+')) {
        priceChangeEl.classList.add('positive');
    } else if (data.priceChange.startsWith('-')) {
        priceChangeEl.classList.add('negative');
    }
    
    document.getElementById('price-high').textContent = data.priceHigh;
    document.getElementById('price-low').textContent = data.priceLow;
    document.getElementById('analysis-text').textContent = data.analysis;
    document.getElementById('generate-time').textContent = new Date().toLocaleTimeString('zh-CN');

    // Render Chart
    renderChart(data.chartData, data.chartLabels);

    // Show card
    hideLoading();
    defaultState.classList.add('hidden');
    priceCard.classList.remove('hidden');
}

// Render Chart
function renderChart(chartData, chartLabels) {
    const ctx = document.getElementById('price-chart').getContext('2d');
    
    // Destroy existing chart
    if (priceChart) {
        priceChart.destroy();
    }

    // Determine if price is going up or down
    const isPositive = chartData[chartData.length - 1] >= chartData[0];
    const gradientColor = isPositive ? 'rgba(16, 185, 129, ' : 'rgba(239, 68, 68, ';
    const lineColor = isPositive ? '#10b981' : '#ef4444';

    // Create gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, 150);
    gradient.addColorStop(0, gradientColor + '0.3)');
    gradient.addColorStop(1, gradientColor + '0)');

    priceChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: chartLabels || chartData.map((_, i) => `${9 + i}:00`),
            datasets: [{
                data: chartData,
                borderColor: lineColor,
                backgroundColor: gradient,
                borderWidth: 2,
                fill: true,
                tension: 0.4,
                pointRadius: 0,
                pointHoverRadius: 4,
                pointHoverBackgroundColor: lineColor
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: '#1e293b',
                    titleColor: '#f8fafc',
                    bodyColor: '#94a3b8',
                    borderColor: '#334155',
                    borderWidth: 1,
                    padding: 10,
                    displayColors: false,
                    callbacks: {
                        label: function(context) {
                            return '价格: ' + context.parsed.y.toFixed(2);
                        }
                    }
                }
            },
            scales: {
                x: {
                    display: true,
                    grid: {
                        display: false
                    },
                    ticks: {
                        color: '#64748b',
                        font: {
                            size: 10
                        },
                        maxRotation: 0,
                        maxTicksLimit: 6
                    }
                },
                y: {
                    display: true,
                    position: 'right',
                    grid: {
                        color: 'rgba(51, 65, 85, 0.5)',
                        drawBorder: false
                    },
                    ticks: {
                        color: '#64748b',
                        font: {
                            size: 10
                        },
                        maxTicksLimit: 5,
                        callback: function(value) {
                            return value.toFixed(1);
                        }
                    }
                }
            },
            interaction: {
                intersect: false,
                mode: 'index'
            }
        }
    });
}

// Show Loading State
function showLoading() {
    generateBtn.disabled = true;
    defaultState.classList.add('hidden');
    priceCard.classList.add('hidden');
    loadingState.classList.remove('hidden');
}

// Hide Loading State
function hideLoading() {
    generateBtn.disabled = false;
    loadingState.classList.add('hidden');
}

// Show Error
function showError(message) {
    hideLoading();
    defaultState.classList.add('hidden');
    priceCard.classList.add('hidden');
    
    // Create error state if not exists
    let errorState = document.querySelector('.error-state');
    if (!errorState) {
        errorState = document.createElement('div');
        errorState.className = 'error-state';
        errorState.innerHTML = `
            <div class="error-icon">❌</div>
            <p class="error-message"></p>
            <button class="retry-btn" onclick="location.reload()">重试</button>
        `;
        document.getElementById('card-container').appendChild(errorState);
    }
    
    errorState.querySelector('.error-message').textContent = message;
    errorState.classList.remove('hidden');
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    console.log('App initialized');
});
