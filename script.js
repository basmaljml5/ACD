// 1. Firebase & Supabase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyBZR0zw0xB1Ne5QS2IjlaQNRH37JkmphNI",
    authDomain: "acd-project-3ca5e.firebaseapp.com",
    projectId: "acd-project-3ca5e",
    storageBucket: "acd-project-3ca5e.firebasestorage.app",
    messagingSenderId: "45376089115",
    appId: "1:45376089115:web:bb6042cddd9035f5819cbe"
};
let db, supabaseClient;
// Initialize Firebase immediately if SDK is loaded
if (typeof firebase !== 'undefined') {
if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
    }
    db = firebase.firestore();
    db.settings({ experimentalAutoDetectLongPolling: true, useFetchStreams: false });
    window.db = db;
}

// Suppress Firebase logs
if (typeof console !== 'undefined') {
    const originalConsoleWarn = console.warn;
    console.warn = function(...args) {
        if (args[0] && typeof args[0] === 'string' && args[0].includes('@firebase')) return;
        originalConsoleWarn.apply(console, args);
    };
}

// Initialize Supabase if SDK is loaded
if (typeof supabase !== 'undefined') {
    supabaseClient = supabase.createClient(
        'https://shhfulzutbwrdmgxyhod.supabase.co',
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNoaGZ1bHp1dGJ3cmRtZ3h5aG9kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc3NTgxODMsImV4cCI6MjA5MzMzNDE4M30.7xQ1lb64DYyTo2BhfuMyfgYnz3K48K8xSn30pT_AQM0'
    );
}
// 1.1 Error Logger
window.onerror = function(message, source, lineno, colno, error) {
    if (db) {
        db.collection('system_errors').add({
            message,
            source,
            lineno,
            path: window.location.pathname,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
    }
};
window.onunhandledrejection = function(event) {
    if (db) {
        db.collection('system_errors').add({
            message: 'Promise rejection: ' + event.reason,
            path: window.location.pathname,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
    }
};
document.addEventListener('DOMContentLoaded', () => {
    // Language State (initialized early to avoid reference errors)
    let currentLang = document.documentElement.lang || 'en';
    // 0. Security Check (IP Blocking)
    async function checkSecurity() {
        try {
            const res = await fetch('https://api.ipify.org?format=json');
            const ipData = await res.json();
            const blockedSnap = await db.collection('blocked_ips').where('ip', '==', ipData.ip).get();
            if (!blockedSnap.empty) {
                document.body.innerHTML = `
                    <div style="height:100vh; background:#020205; color:white; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:2rem; font-family:'Outfit', sans-serif;">
                        <div style="font-size:5rem; color:#ef4444; margin-bottom:2rem;"><i class="ri-shield-flash-line"></i></div>
                        <h1 style="font-size:3rem; margin-bottom:1rem;">Ø¹Ø°Ø±Ø§Ù‹ØŒ Ø§Ù„ÙˆØµÙˆÙ„ Ù…Ø­Ø¸ÙˆØ±</h1>
                        <p style="color:#94a3b8; font-size:1.2rem; max-width:500px;">ØªÙ… Ø­Ø¸Ø± Ø¹Ù†ÙˆØ§Ù† Ø§Ù„Ù€ IP Ø§Ù„Ø®Ø§Øµ Ø¨Ùƒ (${ipData.ip}) Ø¨Ø³Ø¨Ø¨ Ù†Ø´Ø§Ø· Ù…Ø´Ø¨ÙˆÙ‡. Ø¥Ø°Ø§ ÙƒÙ†Øª ØªØ¹ØªÙ‚Ø¯ Ø£Ù† Ù‡Ø°Ø§ Ø®Ø·Ø£ØŒ ÙŠØ±Ø¬Ù‰ Ø§Ù„ØªÙˆØ§ØµÙ„ Ù…Ø¹ Ø§Ù„Ø¥Ø¯Ø§Ø±Ø©.</p>
                        <div style="margin-top:3rem; opacity:0.3; font-family:'Outfit';">ACCESS DENIED - SECURITY SHIELD</div>
                    </div>
                `;
            }
        } catch(e) { console.log("Security check error:", e); }
    }
    checkSecurity();

    

    // 2. Smooth Scrolling for Navigation Links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            if (targetId === '#') return;
            const targetElement = document.querySelector(targetId);
            if (targetElement) {
                targetElement.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
    // 3. Subtle Parallax for Background Orbs & Stars based on mouse movement
    const orbs = document.querySelectorAll('.bg-orb');
    let starLayers = []; // Will be populated by the star generator
document.addEventListener('mousemove', (e) => {
        const mouseX = e.clientX / window.innerWidth;
        const mouseY = e.clientY / window.innerHeight;
        orbs.forEach((orb, index) => {
            const speed = (index + 1) * 20;
            const x = (mouseX * speed) - (speed / 2);
            const y = (mouseY * speed) - (speed / 2);
            orb.style.transform = `translate(${x}px, ${y}px) scale(${1 + (index * 0.05)})`;
        });
        starLayers.forEach((layer, index) => {
            const speed = (index + 1) * 10;
            const x = (mouseX * speed) - (speed / 2);
            const y = (mouseY * speed) - (speed / 2);
            layer.style.transform = `translate(${x}px, ${y}px)`;
        });
        // Mouse trail effect on stars
        const stars = document.querySelectorAll('.star');
        const mouseXpx = e.clientX;
        const mouseYpx = e.clientY;
        stars.forEach(star => {
            const rect = star.getBoundingClientRect();
            const starX = rect.left + rect.width / 2;
            const starY = rect.top + rect.height / 2;
            const distance = Math.sqrt(Math.pow(mouseXpx - starX, 2) + Math.pow(mouseYpx - starY, 2));
            if (distance < 150) {
                const pushX = (starX - mouseXpx) / distance * (150 - distance) * 0.3;
                const pushY = (starY - mouseYpx) / distance * (150 - distance) * 0.3;
                star.style.transform = `translate(${pushX}px, ${pushY}px)`;
                star.style.zIndex = '1000';
                star.style.transition = 'transform 0.1s ease-out';
                star.classList.add('mouse-near');
            } else {
                star.style.transform = '';
                star.style.zIndex = '';
                star.classList.remove('mouse-near');
            }
        });
    });

    // 7. Space Background Generator
    function createSpaceBackground() {
        const spaceBg = document.createElement('div');
        spaceBg.className = 'space-background';
        document.body.prepend(spaceBg);
        for(let i=0; i<3; i++) {
            const layer = document.createElement('div');
            layer.className = `star-layer layer-${i+1}`;
            spaceBg.appendChild(layer);
            starLayers.push(layer);
            const drifter = document.createElement('div');
            drifter.className = `star-drifter drift-${i+1}`;
            layer.appendChild(drifter);
            const numStars = i === 0 ? 120 : i === 1 ? 50 : 20;
            const size = i === 0 ? 1.5 : i === 1 ? 2.5 : 3.5;
            for(let j=0; j<numStars; j++) {
                const left = `${Math.random() * 100}vw`;
                const top = `${Math.random() * 100}vh`;
                const op = Math.random() * 0.8 + 0.2;
                const delay = `${Math.random() * 5}s`;
                const isAccent = Math.random() > 0.8;
                const createStar = (offsetY) => {
                    const star = document.createElement('div');
                    star.className = isAccent ? 'star star-accent' : 'star';
                    star.style.width = `${size}px`;
                    star.style.height = `${size}px`;
                    star.style.left = left;
                    star.style.top = `calc(${top} + ${offsetY})`;
                    star.style.opacity = op;
                    star.style.animationDelay = delay;
                    return star;
                };
                drifter.appendChild(createStar('0px'));
                drifter.appendChild(createStar('100vh'));
            }
        }
    }
    createSpaceBackground();
    // 4. Contact Form Submission (Firebase & Supabase Integration)
    const contactForm = document.getElementById('contactForm');
    if(contactForm) {
        contactForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = contactForm.querySelector('button[type="submit"]');
            const originalText = btn.innerHTML;
            btn.innerHTML = '<i class="ri-loader-4-line spinner-icon"></i> ' + (translations && translations[currentLang] && translations[currentLang].sending || 'Sending...');
            btn.disabled = true;
            try {
                const name = document.getElementById('contactName').value;
                const email = document.getElementById('contactEmail').value;
                const type = document.getElementById('contactType').value;
                const message = document.getElementById('contactMsg').value;
                const imageFile = document.getElementById('contactImage').files[0];
                let imageUrl = null;
                // 1. Upload Image to Supabase if exists
                if (imageFile && supabaseClient) {
                    // Pre-upload Compression (Basic)
                    const compressedBlob = await new Promise((resolve) => {
                        const reader = new FileReader();
                        reader.readAsDataURL(imageFile);
                        reader.onload = (ev) => {
                            const img = new Image();
                            img.src = ev.target.result;
                            img.onload = () => {
                                const canvas = document.createElement('canvas');
                                const ctx = canvas.getContext('2d');
                                const scale = img.width > 1200 ? 1200 / img.width : 1;
                                canvas.width = img.width * scale;
                                canvas.height = img.height * scale;
                                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                                canvas.toBlob(resolve, 'image/jpeg', 0.7);
                            };
                        };
                    });
                    const fileName = `${Date.now()}_upload.jpg`;
                    const { data, error } = await supabaseClient.storage
                        .from('acd-uploads')
                        .upload(fileName, compressedBlob);
                    if (error) throw error;
                    const { data: publicUrlData } = supabaseClient.storage
                        .from('acd-uploads')
                        .getPublicUrl(fileName);
                    imageUrl = publicUrlData.publicUrl;
                }
                // 2. Save Data to Firebase Firestore
                if (db) {
                    await db.collection('contact_messages').add({
                        name,
                        email,
                        type,
                        message,
                        imageUrl,
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                }
                btn.innerHTML = '<i class="ri-check-double-line"></i> ' + (translations && translations[currentLang] && translations[currentLang].sent_success || 'Sent Successfully');
                btn.style.background = '#2d6a4f';
                setTimeout(() => {
                    btn.innerHTML = originalText;
                    btn.disabled = false;
                    btn.style.background = '';
                    contactForm.reset();
                }, 3000);
            } catch (error) {
                console.error("Submission error:", error);
                btn.innerHTML = '<i class="ri-error-warning-line"></i> ' + (translations && translations[currentLang] && translations[currentLang].error_occurred || 'Error Occurred');
                btn.style.background = '#c1121f';
                setTimeout(() => {
                    btn.innerHTML = originalText;
                    btn.disabled = false;
                    btn.style.background = '';
                }, 3000);
            }
        });
    }
    // 4.1 Firebase Auth Logic
    const formLogin = document.getElementById('formLogin');
    const formRegister = document.getElementById('formRegister');
    if (formRegister && window.firebase) {
        formRegister.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = formRegister.querySelector('button[type="submit"]');
            const originalText = btn.innerHTML;
            const name = document.getElementById('regName').value;
            const email = document.getElementById('regEmail').value;
            const pass = document.getElementById('regPass').value;
            btn.disabled = true;
            btn.innerHTML = '<i class="ri-loader-4-line spinner-icon"></i> ' + (translations && translations[currentLang] && translations[currentLang].creating || 'Creating...');
            try {
                const userCredential = await firebase.auth().createUserWithEmailAndPassword(email, pass);
                const user = userCredential.user;
                if (db) {
                    await db.collection('users').doc(user.uid).set({
                        name: name,
                        email: email,
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                }
                btn.innerHTML = '<i class="ri-check-line"></i> ' + (translations && translations[currentLang] && translations[currentLang].success || 'Success');
                btn.style.background = '#2d6a4f';
                setTimeout(() => { window.location.href = 'index.html'; }, 1500);
            } catch (error) {
                alert(error.message);
                btn.disabled = false;
                btn.innerHTML = originalText;
                btn.style.background = '';
            }
        });
    }
    if (formLogin && window.firebase) {
        formLogin.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = formLogin.querySelector('button[type="submit"]');
            const originalText = btn.innerHTML;
            const email = document.getElementById('loginEmail').value;
            const pass = document.getElementById('loginPass').value;
            btn.disabled = true;
            btn.innerHTML = '<i class="ri-loader-4-line spinner-icon"></i> ' + (translations && translations[currentLang] && translations[currentLang].logging_in || 'Logging in...');
            try {
                await firebase.auth().signInWithEmailAndPassword(email, pass);
                btn.innerHTML = '<i class="ri-check-line"></i> ' + (translations && translations[currentLang] && translations[currentLang].success || 'Success');
                btn.style.background = '#2d6a4f';
                setTimeout(() => { window.location.href = 'index.html'; }, 1500);
            } catch (error) {
                alert(error.message);
                btn.disabled = false;
                btn.innerHTML = originalText;
                btn.style.background = '';
            }
        });
    }
    // 5. Dynamic Data Loading (Team & Blog) - Real-time
    function loadTeamAndBlog() {
        if (!db) return;
        // Listen to Team
        const teamTrack = document.getElementById('teamTrack');
        if (teamTrack) {
            db.collection('team').orderBy('order', 'asc').onSnapshot(teamSnap => {
                teamTrack.innerHTML = '';
                if (teamSnap.empty) {
                    teamTrack.innerHTML = '<p style="color:var(--clr-text-muted); padding:2rem;">' + (translations && translations[currentLang] && translations[currentLang].no_members || 'No team members yet') + '</p>';
                    return;
                }
                teamSnap.forEach(doc => {
                    const data = doc.data();
                    const name = currentLang === 'ar' ? (data.name_ar || data.name) : data.name;
                    const role = currentLang === 'ar' ? (data.role_ar || data.role) : data.role;
                    const desc = currentLang === 'ar' ? (data.desc_ar || data.desc) : data.desc;
                    const memberDiv = document.createElement('div');
                    memberDiv.className = 'team-member';
                    memberDiv.innerHTML = `
                        <div class="member-frame glass-card">
                            <div class="avatar-container">
                                ${data.image ? `<img src="${data.image}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">` : data.avatar}
                            </div>
                            <h4>${name}</h4>
                            <span class="role">${role}</span>
                            <p class="member-desc">${desc}</p>
                            <div class="member-socials">
                                ${data.fb ? `<a href="${data.fb}" target="_blank" class="social-icon"><i class="ri-facebook-fill"></i></a>` : ''}
                                ${data.li ? `<a href="${data.li}" target="_blank" class="social-icon"><i class="ri-linkedin-fill"></i></a>` : ''}
                                ${data.wa ? `<a href="https://wa.me/${data.wa}" target="_blank" class="social-icon"><i class="ri-whatsapp-line"></i></a>` : ''}
                            </div>
                        </div>
                    `;
                    memberDiv.querySelector('.member-frame').onclick = () => openTeamModal(data);
                    teamTrack.appendChild(memberDiv);
                });
                // Seamless Infinite Loop Logic
                const originalItems = Array.from(teamTrack.children);
                if (originalItems.length > 0) {
                    // Clone items once to create a seamless loop (Total 2 sets)
                    originalItems.forEach(item => {
                        const clone = item.cloneNode(true);
                        // Re-bind the click event for clones
                        const frame = clone.querySelector('.member-frame');
                        const originalFrame = item.querySelector('.member-frame');
                        if (frame && originalFrame) {
                            frame.onclick = originalFrame.onclick;
                        }
                        teamTrack.appendChild(clone);
                    });
                    // Apply infinite scroll animation with customizable settings
                    teamTrack.style.width = 'max-content';
                    teamTrack.style.display = 'flex';
                    
                    const teamSection = document.getElementById('team');
                    
                    // Get team settings from Firestore
                    db.collection('settings').doc('team').get().then(settingsDoc => {
                        let carouselSpeed = 30;
                        let carouselDelay = 2000;
                        
                        if (settingsDoc.exists && settingsDoc.data()) {
                            const s = settingsDoc.data();
                            carouselSpeed = s.carouselSpeed || 30;
                            carouselDelay = (s.carouselDelay || 2) * 1000;
                        }
                        
                        const duration = carouselSpeed;
                        
                        if (teamSection && typeof IntersectionObserver !== 'undefined') {
                            const observer = new IntersectionObserver((entries) => {
                                entries.forEach(entry => {
                                    if (entry.isIntersecting) {
                                        setTimeout(() => {
                                            teamTrack.style.animation = `scrollLTR ${duration}s linear infinite`;
                                        }, carouselDelay);
                                        observer.disconnect();
                                    }
                                });
                            }, { threshold: 0.3 });
                            observer.observe(teamSection);
                        } else {
                            // Fallback if IntersectionObserver not supported
                            setTimeout(() => {
                                teamTrack.style.animation = `scrollLTR ${duration}s linear infinite`;
                            }, carouselDelay);
                        }
                    }).catch(() => {
                        // Default values if settings not found
                        const duration = 30;
                        if (teamSection && typeof IntersectionObserver !== 'undefined') {
                            const observer = new IntersectionObserver((entries) => {
                                entries.forEach(entry => {
                                    if (entry.isIntersecting) {
                                        setTimeout(() => {
                                            teamTrack.style.animation = `scrollLTR ${duration}s linear infinite`;
                                        }, 2000);
                                        observer.disconnect();
                                    }
                                });
                            }, { threshold: 0.3 });
                            observer.observe(teamSection);
                        }
                    });
                }
            });
        }
        // Listen to Blog
        const blogGrid = document.getElementById('blogGrid');
        const blogLoadMoreContainer = document.getElementById('blogLoadMoreContainer');
        const btnLoadMoreBlog = document.getElementById('btnLoadMoreBlog');
        let visibleBlogCount = 8;
        let allBlogDocs = [];
        if (blogGrid) {
            db.collection('blog').onSnapshot(blogSnap => {
                allBlogDocs = [];
                blogSnap.forEach(doc => allBlogDocs.push({ id: doc.id, ...doc.data() }));
                renderBlogs();
            });
        }
        function renderBlogs() {
            if (!blogGrid) return;
            blogGrid.innerHTML = '';
            const toShow = allBlogDocs.slice(0, visibleBlogCount);
            toShow.forEach(data => {
                const title = currentLang === 'ar' ? (data.title_ar || data.title) : data.title;
                const desc = currentLang === 'ar' ? (data.desc_ar || data.desc) : data.desc;
                const cat = currentLang === 'ar' ? (data.category_ar || data.category) : data.category;
                const article = document.createElement('article');
                article.className = 'glass-card blog-card';
                article.innerHTML = `
                    <div class="blog-image" style="background-image: url('${data.image}')"></div>
                    <div class="blog-content">
                        <span class="blog-cat">${cat}</span>
                        <h3>${title}</h3>
                    </div>
                `;
                article.onclick = () => openBlogModal(data);
                blogGrid.appendChild(article);
            });
            if (allBlogDocs.length > visibleBlogCount) {
                blogLoadMoreContainer.classList.remove('hidden');
            } else {
                blogLoadMoreContainer.classList.add('hidden');
            }
        }
        if (btnLoadMoreBlog) {
            btnLoadMoreBlog.onclick = () => {
                visibleBlogCount += 8;
                renderBlogs();
            };
        }
        // Listen to Diary
        const diaryTimeline = document.querySelector('.diary-timeline');
        if (diaryTimeline) {
            db.collection('diary').onSnapshot(diarySnap => {
                if (!diarySnap.empty) {
                    diaryTimeline.innerHTML = '';
                    diarySnap.forEach(doc => {
                        const data = doc.data();
                        const title = currentLang === 'ar' ? (data.title_ar || data.title) : data.title;
                        const desc = currentLang === 'ar' ? (data.desc_ar || data.desc) : data.desc;
                        const date = currentLang === 'ar' ? (data.date_ar || data.date) : data.date;
                        diaryTimeline.innerHTML += `
                            <div class="diary-item glass-card">
                                <div class="diary-date">${date}</div>
                                <h4>${title}</h4>
                                <p>${desc}</p>
                            </div>
                        `;
                    });
                }
            });
        }
        // Listen to Roadmap
        const roadmapContainer = document.querySelector('.roadmap-container');
        if (roadmapContainer) {
            db.collection('roadmap').onSnapshot(rmSnap => {
                if (!rmSnap.empty) {
                    roadmapContainer.innerHTML = '';
                    rmSnap.forEach((doc, index) => {
                        const data = doc.data();
                        const title = currentLang === 'ar' ? (data.title_ar || data.title) : data.title;
                        const desc = currentLang === 'ar' ? (data.desc_ar || data.desc) : data.desc;
                        const date = currentLang === 'ar' ? (data.date_ar || data.date) : data.date;
                        roadmapContainer.innerHTML += `
                            <div class="roadmap-item ${index === rmSnap.size - 1 ? 'active' : ''}">
                                <div class="roadmap-marker ${index === rmSnap.size - 1 ? 'pulse' : ''}"></div>
                                <div class="glass-card roadmap-content">
                                    <span class="rm-date">${date}</span>
                                    <h4>${title}</h4>
                                    <p>${desc}</p>
                                </div>
                            </div>
                        `;
                    });
                }
            }, err => console.log("Roadmap sync error:", err));
        }
        // Listen to Components
        const componentsTrack = document.getElementById('componentsTrack');
        if (componentsTrack) {
            db.collection('components').onSnapshot(snap => {
                componentsTrack.innerHTML = '';
                if (snap.empty) {
                    componentsTrack.innerHTML = '<p style="color:var(--clr-text-muted); padding:2rem;">' + (translations && translations[currentLang] && translations[currentLang].no_components || 'No components added yet') + '</p>';
                    return;
                }
                snap.forEach(doc => {
                    const data = doc.data();
                    const name = currentLang === 'ar' ? (data.name_ar || data.name) : data.name;
                    const desc = currentLang === 'ar' ? (data.desc_ar || data.desc) : data.desc;
                    const iconContent = data.image ? `<img src="${data.image}" style="width:100%; height:100%; border-radius:12px; object-fit:cover;">` : `<i class="${data.icon}"></i>`;
                    componentsTrack.innerHTML += `
                        <div class="glass-card component-card">
                            <div class="card-icon">${iconContent}</div>
                            <h3>${name}</h3>
                            <p>${desc}</p>
                            <div class="tech-spec-grid">
                                ${data.spec1L ? `<div class="spec-item"><span class="val">${data.spec1V}</span><span class="lbl">${data.spec1L}</span></div>` : ''}
                                ${data.spec2L ? `<div class="spec-item"><span class="val">${data.spec2V}</span><span class="lbl">${data.spec2L}</span></div>` : ''}
                            </div>
                        </div>
                    `;
                });
            });
        }
        // Listen to Gallery
        const galleryGrid = document.getElementById('galleryGrid');
        if (galleryGrid) {
            db.collection('gallery').orderBy('createdAt', 'desc').onSnapshot(snap => {
                galleryGrid.innerHTML = '';
                if (snap.empty) {
                    galleryGrid.innerHTML = '<p style="color:var(--clr-text-muted); padding:2rem; text-align:center; grid-column: 1/-1;">No images in gallery yet</p>';
                    return;
                }
                snap.forEach(doc => {
                    const data = doc.data();
                    const title = currentLang === 'ar' ? (data.title_ar || data.title) : data.title;
                    const desc = currentLang === 'ar' ? (data.desc_ar || data.desc) : data.desc;
                    const category = currentLang === 'ar' ? (data.category_ar || data.category) : data.category;
                    const safeTitle = (title || '').replace(/'/g, "\\'").replace(/"/g, '\\"');
                    const safeDesc = (desc || '').replace(/'/g, "\\'").replace(/"/g, '\\"');
                    const safeCat = (category || '').replace(/'/g, "\\'").replace(/"/g, '\\"');
                    
                    galleryGrid.innerHTML += `
                        <div class="gallery-item glass-card" onclick="openGalleryModal('${data.image}', '${safeTitle}', '${safeDesc}', '${safeCat}')">
                            <img src="${data.image}" alt="${title}" loading="lazy">
                            <span class="gallery-category-badge">${category}</span>
                            <div class="gallery-overlay">
                                <h4>${title}</h4>
                                <p>${desc || ''}</p>
                            </div>
                            <div class="gallery-zoom-icon">
                                <i class="ri-zoom-in-line"></i>
                            </div>
                        </div>
                    `;
                });
            });
        }
        // Listen to Library
        const libraryTrack = document.getElementById('libraryTrack');
        if (libraryTrack) {
            db.collection('library').onSnapshot(snap => {
                libraryTrack.innerHTML = '';
                if (snap.empty) {
                    libraryTrack.innerHTML = '<p style="color:var(--clr-text-muted); padding:2rem;">المكتبة فارغة حالياً</p>';
                    return;
                }
                snap.forEach(doc => {
                    const data = doc.data();
                    const fileType = (data.fileType || '').toLowerCase();
                    const fileIcon = fileType === 'pdf' ? 'ri-file-pdf-2-line' : 
                                    ['dwg', 'dxf'].includes(fileType) ? 'ri-draft-line' :
                                    fileType === 'stl' ? 'ri-cube-line' :
                                    ['zip', 'rar'].includes(fileType) ? 'ri-folder-zip-line' : 'ri-file-pdf-2-line';
                    libraryTrack.innerHTML += `
                        <div class="glass-card library-card">
                            <div class="doc-icon">${data.image ? `<img src="${data.image}" style="width:100%; height:100%; border-radius:12px; object-fit:cover;">` : `<i class="${fileIcon}"></i>`}</div>
                            <div class="doc-info">
                                <h4>${currentLang === 'ar' ? (data.title_ar || data.title) : data.title}</h4>
                                <span>${currentLang === 'ar' ? (data.category_ar || data.category) : data.category}</span>
                            </div>
                            <button class="btn btn-download" onclick="openDownloadModal('${data.file || data.link || ''}', '${data.fileName || data.title || 'file'}')"><i class="ri-download-cloud-2-line"></i> <span data-i18n="btn_download">Download</span></button>
                        </div>
                    `;
                });
            });
        }
        // Listen to Supervisors
        const supervisorsTrack = document.getElementById('supervisorsTrack');
        if (supervisorsTrack) {
            db.collection('supervisors').onSnapshot(supSnap => {
                supervisorsTrack.innerHTML = '';
                if (supSnap.empty) {
                    supervisorsTrack.innerHTML = '<p style="color:var(--clr-text-muted); padding:2rem;">' + (translations && translations[currentLang] && translations[currentLang].no_supervisors || 'No supervisors yet') + '</p>';
                    return;
                }
                supSnap.forEach(doc => {
                    const data = doc.data();
                    const avatar = data.image ? `<img src="${data.image}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">` : data.avatar || data.name.charAt(0);
                    supervisorsTrack.innerHTML += `
                        <div class="team-member supervisor">
                            <div class="member-frame glass-card">
                                <div class="avatar-container">${avatar}</div>
                                <h4>${currentLang === 'ar' ? (data.name_ar || data.name) : data.name}</h4>
                                <span class="role">${currentLang === 'ar' ? (data.role_ar || data.role) : data.role}</span>
                                <p class="member-desc">${data.desc}</p>
                                <div class="member-socials">
                                    ${data.fb ? `<a href="${data.fb}" target="_blank" class="social-icon"><i class="ri-facebook-fill"></i></a>` : ''}
                                    ${data.li ? `<a href="${data.li}" target="_blank" class="social-icon"><i class="ri-linkedin-fill"></i></a>` : ''}
                                    ${data.wa ? `<a href="https://wa.me/${data.wa}" target="_blank" class="social-icon"><i class="ri-whatsapp-line"></i></a>` : ''}
                                </div>
                            </div>
                        </div>
                    `;
                });
            });
        }
    }
    loadTeamAndBlog();
    
// Load Users from Firestore
    function loadUsers() {
        const usersTrack = document.getElementById('usersTrack');
        if (!usersTrack || !db) return;
        
        console.log('Loading users from Firestore...');
        
        db.collection('users').onSnapshot(snap => {
            console.log('Users found:', snap.size);
            usersTrack.innerHTML = '';
            if (snap.empty) {
                usersTrack.innerHTML = '<p style="color:var(--clr-text-muted); padding:2rem;">' + (translations && translations[currentLang] && translations[currentLang].no_users || 'No users yet') + '</p>';
                return;
            }
            const users = [];
            snap.forEach(doc => {
                const data = doc.data();
                console.log('User data:', data);
                users.push({id: doc.id, ...data});
            });
            
            users.sort((a, b) => {
                if (a.createdAt && b.createdAt) {
                    return b.createdAt.seconds - a.createdAt.seconds;
                }
                return 0;
            });
            
            users.forEach(user => {
                const displayName = user.name || user.email?.split('@')[0] || 'Member';
                const memberDiv = document.createElement('div');
                memberDiv.className = 'team-member';
                memberDiv.innerHTML = `
                    <div class="member-frame glass-card">
                        <div class="avatar-container">
                            ${user.photoURL ? `<img src="${user.photoURL}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">` : `<div class="avatar-initials" style="width:100%; height:100%; border-radius:50%; background:linear-gradient(135deg, var(--clr-primary), var(--clr-cyan)); display:flex; align-items:center; justify-content:center; font-size:1.5rem; font-weight:bold; color:white;">${displayName.charAt(0).toUpperCase()}</div>`}
                        </div>
                        <h4>${displayName}</h4>
                        <span class="role">${user.role || 'Contributor'}</span>
                        <p class="member-desc">${user.bio || ''}</p>
                        <div class="member-socials">
                            ${user.fb ? `<a href="${user.fb}" target="_blank" class="social-icon"><i class="ri-facebook-fill"></i></a>` : ''}
                            ${user.li ? `<a href="${user.li}" target="_blank" class="social-icon"><i class="ri-linkedin-fill"></i></a>` : ''}
                            ${user.wa ? `<a href="https://wa.me/${user.wa}" target="_blank" class="social-icon"><i class="ri-whatsapp-line"></i></a>` : ''}
                        </div>
                    </div>
                `;
                usersTrack.appendChild(memberDiv);
            });
            
            const originalItems = Array.from(usersTrack.children);
            if (originalItems.length > 0) {
                originalItems.forEach(item => {
                    const clone = item.cloneNode(true);
                    usersTrack.appendChild(clone);
                });
                usersTrack.style.width = 'max-content';
                usersTrack.style.display = 'flex';
                usersTrack.style.animation = 'scrollLTR 30s linear infinite';
            }
        }, err => {
            console.error('Error loading users:', err);
            usersTrack.innerHTML = '<p style="color:var(--clr-text-muted); padding:2rem;">Error loading members</p>';
});
    }
    loadUsers();

    const teamModal = document.getElementById('teamModal');
    const closeTeamModal = document.getElementById('closeTeamModal');
    const blogModal = document.getElementById('blogModal');
    const closeBlogModal = document.getElementById('closeBlogModal');
    function openBlogModal(data) {
        if (!blogModal) return;
        document.getElementById('modalBlogImg').src = data.image || '';
        document.getElementById('modalBlogCategory').innerText = data.category || '';
        document.getElementById('modalBlogTitle').innerText = data.title || '';
        document.getElementById('modalBlogContent').innerHTML = data.desc || '';
        blogModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
    if (closeBlogModal) {
        closeBlogModal.onclick = () => {
            blogModal.classList.remove('active');
            document.body.style.overflow = 'auto';
        };
    }
    // Close on overlay click
    if (blogModal) {
        blogModal.onclick = (e) => {
            if (e.target === blogModal) {
                blogModal.classList.remove('active');
                document.body.style.overflow = 'auto';
            }
        };
    }
    // Gallery Modal Functions
    function openGalleryModal(image, title, desc, category) {
        const modal = document.getElementById('galleryModal');
        if (!modal) return;
        document.getElementById('galleryModalImg').src = image || '';
        document.getElementById('galleryModalTitle').innerText = title || '';
        document.getElementById('galleryModalDesc').innerText = desc || '';
        document.getElementById('galleryModalCategory').innerText = category || '';
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
    function closeGalleryModal() {
        const modal = document.getElementById('galleryModal');
        if (modal) {
            modal.classList.remove('active');
            document.body.style.overflow = 'auto';
        }
    }
    function openTeamModal(data) {
        if (!teamModal) return;
        const avatarEl = document.getElementById('modalAvatar');
        if (data.image) {
            avatarEl.innerHTML = `<img src="${data.image}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">`;
        } else {
            avatarEl.innerText = data.avatar;
        }
        document.getElementById('modalName').innerText = data.name;
        document.getElementById('modalRole').innerText = data.role;
        document.getElementById('modalDesc').innerText = data.desc;
        const socialContainer = document.getElementById('modalSocials');
        if (socialContainer) {
            socialContainer.innerHTML = `
                ${data.fb ? `<a href="${data.fb}" target="_blank" class="btn btn-outline" style="padding: 0.8rem;"><i class="ri-facebook-fill"></i></a>` : ''}
                ${data.li ? `<a href="${data.li}" target="_blank" class="btn btn-outline" style="flex:1;"><i class="ri-linkedin-fill"></i> Visit Profile</a>` : ''}
                ${data.wa ? `<a href="https://wa.me/${data.wa}" target="_blank" class="btn btn-outline" style="padding: 0.8rem;"><i class="ri-whatsapp-line"></i></a>` : ''}
            `;
        }
        teamModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
        // Close modal
        if (closeTeamModal) {
            closeTeamModal.addEventListener('click', () => {
                teamModal.classList.remove('active');
                document.body.style.overflow = 'auto';
            });
        }
        if (teamModal) {
            teamModal.addEventListener('click', (e) => {
                if(e.target === teamModal) {
                    teamModal.classList.remove('active');
                    document.body.style.overflow = 'auto';
                }
            });
        }
    // 6. Language & i18n Logic
    const langToggle = document.getElementById('langToggle');
    // currentLang already defined at top
    if (typeof translations !== 'undefined') {
        // Load translations from Firestore
        if (db) {
            db.collection('translations').doc('ar').onSnapshot(doc => {
                if (doc.exists) {
                    const data = doc.data();
                    for (const key in data) {
                        if (data[key] && data[key].trim() !== '') {
                            translations.ar[key] = data[key];
                        }
                    }
                    applyLanguage(currentLang);
                }
            });
            db.collection('translations').doc('en').onSnapshot(doc => {
                if (doc.exists) {
                    const data = doc.data();
                    for (const key in data) {
                        if (data[key] && data[key].trim() !== '') {
                            translations.en[key] = data[key];
                        }
                    }
                    applyLanguage(currentLang);
                }
            });
        }
        const arToKey = {};
        for (const [key, value] of Object.entries(translations.ar)) {
            arToKey[value.trim()] = key;
        }
        
        function tagElementsWithI18n(element) {
            for (const child of element.childNodes) {
                if (child.nodeType === Node.TEXT_NODE) {
                    const text = child.textContent.trim();
                    if (text && arToKey[text]) {
                        const parent = child.parentElement;
                        if (!parent.hasAttribute('data-i18n')) {
                            parent.setAttribute('data-i18n', arToKey[text]);
                        }
                    }
                } else if (child.nodeType === Node.ELEMENT_NODE) {
                    tagElementsWithI18n(child);
                }
            }
        }
        document.querySelectorAll('input, textarea').forEach(el => {
            if (el.placeholder && arToKey[el.placeholder.trim()]) {
                el.setAttribute('data-i18n-placeholder', arToKey[el.placeholder.trim()]);
            }
        });
        // Tag all nodes that still have Arabic text
        tagElementsWithI18n(document.body);
        
        function applyLanguage(lang) {
            document.documentElement.lang = lang;
            document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
            document.querySelectorAll('[data-i18n]').forEach(el => {
                const key = el.getAttribute('data-i18n');
                const isHeading = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(el.tagName);
                if (lang === 'ar' && isHeading) {
                    return;
                }
                if (translations[lang][key]) {
                    if (el.innerHTML !== translations[lang][key]) {
                        el.innerHTML = translations[lang][key];
                    }
                }
            });
            document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
                const key = el.getAttribute('data-i18n-placeholder');
                if (translations[lang][key]) {
                    el.placeholder = translations[lang][key];
                }
            });
            // Skip hotspots - keep English names
            if (langToggle) {
                langToggle.innerText = translations[lang]['lang_toggle'];
            }
            // Update Page Metadata
            if (translations[lang]['page_title']) {
                document.title = translations[lang]['page_title'];
            }
            if (translations[lang]['page_desc']) {
                const metaDesc = document.querySelector('meta[name="description"]');
                if (metaDesc) metaDesc.setAttribute('content', translations[lang]['page_desc']);
            }
        }
        // Initialize with default language
        applyLanguage(currentLang);
        if (langToggle) {
            langToggle.addEventListener('click', () => {
                currentLang = currentLang === 'en' ? 'ar' : 'en';
                applyLanguage(currentLang);
            });
        }
    }
    // 8. Global Search Functionality
    const searchToggle = document.getElementById('searchToggle');
    const searchModal = document.getElementById('searchModal');
    const closeSearchModal = document.getElementById('closeSearchModal');
    const searchInput = document.getElementById('searchInput');
    const searchResults = document.getElementById('searchResults');
    let searchIndex = [];
    function buildSearchIndex() {
        searchIndex = [];
        const t_comp = currentLang === 'ar' ? translations.ar.type_component : translations.en.type_component;
        const t_team = currentLang === 'ar' ? translations.ar.type_team : translations.en.type_team;
        const t_blog = currentLang === 'ar' ? translations.ar.type_blog : translations.en.type_blog;
        const t_diary = currentLang === 'ar' ? translations.ar.type_diary : translations.en.type_diary;
        document.querySelectorAll('.component-card').forEach(card => {
            const title = card.querySelector('h3').innerText;
            const desc = card.querySelector('p').innerText;
            searchIndex.push({ type: t_comp, element: card, text: title + ' ' + desc, title: title });
        });
        document.querySelectorAll('.member-frame').forEach(card => {
            const title = card.querySelector('h4').innerText;
            const desc = card.querySelector('.member-desc').innerText;
            searchIndex.push({ type: t_team, element: card, text: title + ' ' + desc, title: title });
        });
        document.querySelectorAll('.blog-card').forEach(card => {
            const title = card.querySelector('h3').innerText;
            const desc = card.querySelector('p').innerText;
            searchIndex.push({ type: t_blog, element: card, text: title + ' ' + desc, title: title });
        });
        document.querySelectorAll('.diary-item').forEach(card => {
            const title = card.querySelector('h4').innerText;
            const desc = card.querySelector('p').innerText;
            searchIndex.push({ type: t_diary, element: card, text: title + ' ' + desc, title: title });
        });
    }
    if(searchToggle && searchModal) {
        searchToggle.addEventListener('click', () => {
            buildSearchIndex();
            searchModal.classList.add('active');
            document.body.style.overflow = 'hidden';
            setTimeout(() => searchInput.focus(), 100);
        });
        if (closeSearchModal) {
            closeSearchModal.addEventListener('click', () => {
                searchModal.classList.remove('active');
                document.body.style.overflow = 'auto';
                if (searchInput) searchInput.value = '';
                if (searchResults) searchResults.innerHTML = '';
            });
        }
        searchModal.addEventListener('click', (e) => {
            if(e.target === searchModal) {
                searchModal.classList.remove('active');
                document.body.style.overflow = 'auto';
            }
        });
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                const query = e.target.value.toLowerCase().trim();
                if (searchResults) searchResults.innerHTML = '';
                if(query.length < 2) return;
                // Log Search Analytics
                if (db) {
                    db.collection('search_queries').add({
                        query,
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    }).catch(e => {});
                }
                const results = searchIndex.filter(item => item.text.toLowerCase().includes(query));
                if(results.length === 0) {
                    const noResText = currentLang === 'ar' ? translations.ar.no_results : translations.en.no_results;
                    if (searchResults) searchResults.innerHTML = `<p class="no-results">${noResText} "${query}"</p>`;
                    return;
                }
                results.forEach(res => {
                    const div = document.createElement('div');
                    div.className = 'search-result-item';
                    div.innerHTML = `
                        <span class="res-type">${res.type}</span>
                        <h4>${res.title}</h4>
                    `;
                    div.addEventListener('click', () => {
                        searchModal.classList.remove('active');
                        document.body.style.overflow = 'auto';
                        res.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        res.element.style.transition = 'all 0.5s';
                        res.element.style.boxShadow = '0 0 30px var(--clr-primary)';
                        setTimeout(() => {
                            res.element.style.boxShadow = '';
                        }, 2000);
                    });
                    if (searchResults) searchResults.appendChild(div);
                });
            });
        }
    }
    // User State Logic (Removed from index.html)
    const sidebar = document.getElementById('sidebar');
    const sidebarToggle = document.getElementById('sidebarToggle');
    const sidebarOverlay = document.getElementById('sidebarOverlay');
    if(sidebarToggle) {
        sidebarToggle.addEventListener('click', () => {
            sidebar.classList.add('active');
            sidebarOverlay.style.display = 'block';
            setTimeout(() => sidebarOverlay.classList.add('active'), 10);
        });
    }
    if(sidebarOverlay) {
        sidebarOverlay.addEventListener('click', () => {
            sidebar.classList.remove('active');
            sidebarOverlay.classList.remove('active');
            setTimeout(() => sidebarOverlay.style.display = 'none', 300);
        });
    }
    // Close sidebar when clicking nav links
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(link => {
        link.addEventListener('click', () => {
            if(window.innerWidth <= 768) {
                sidebar.classList.remove('active');
                sidebarOverlay.classList.remove('active');
                setTimeout(() => sidebarOverlay.style.display = 'none', 300);
            }
        });
    });

    // Site Settings Listener
    if (db) {
        db.collection('settings').doc('global').onSnapshot(doc => {
            if (doc.exists) {
                const data = doc.data();
                // 1. Maintenance Mode
                if (data.maintenanceMode) {
                    document.body.innerHTML = `
                        <div style="height:100vh; background:#020205; color:white; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:2rem; font-family:'Outfit', sans-serif;">
                            <div style="font-size:5rem; color:var(--clr-primary); margin-bottom:2rem;"><i class="ri-tools-line"></i></div>
                            <h1 style="font-size:3rem; margin-bottom:1rem;">Ø§Ù„Ù…ÙˆÙ‚Ø¹ Ù‚ÙŠØ¯ Ø§Ù„ØµÙŠØ§Ù†Ø©</h1>
                            <p style="color:#94a3b8; font-size:1.2rem; max-width:500px;">Ù†Ø­Ù† Ù†Ø¹Ù…Ù„ Ø¹Ù„Ù‰ ØªØ­Ø³ÙŠÙ† ØªØ¬Ø±Ø¨ØªÙƒÙ…. Ø³Ù†Ø¹ÙˆØ¯ Ù‚Ø±ÙŠØ¨Ø§Ù‹!</p>
                            <div style="margin-top:3rem; opacity:0.3; font-family:'Outfit';">MAINTENANCE MODE ACTIVE</div>
                        </div>
                    `;
                    return;
                }
                // 2. Identity
                if (data.brand) document.querySelectorAll('.brand-en').forEach(el => el.innerText = data.brand);
                if (data.teamName) document.querySelectorAll('.brand-sub').forEach(el => el.innerText = data.teamName);
                // 3. Hero - Skip to preserve gradient styling
                // if (data.heroTitle) {
                //     const heroTitleEl = document.querySelector('.hero-title');
                //     if (heroTitleEl) heroTitleEl.innerHTML = data.heroTitle;
                // }
                // if (data.heroSub) {
                //     const heroSubtitleEl = document.querySelector('.hero-subtitle');
                //     if (heroSubtitleEl) heroSubtitleEl.innerText = data.heroSub;
                // }
                // 4. Footer & Contact
                if (data.footerDesc) {
                    const fd = document.getElementById('footerDesc');
                    if (fd) fd.innerText = data.footerDesc;
                }
                if (data.contactEmail) {
                    const fe = document.getElementById('footerEmail');
                    if (fe) { fe.innerText = data.contactEmail; fe.href = `mailto:${data.contactEmail}`; }
                }
                if (data.contactPhone) {
                    const fp = document.getElementById('footerPhone');
                    if (fp) { fp.innerText = data.contactPhone; fp.href = `tel:${data.contactPhone}`; }
                }
                if (data.contactAddress) {
                    const fa = document.getElementById('footerAddress');
                    if (fa) fa.innerText = data.contactAddress;
                }
                if (data.fb) {
                    const fl = document.getElementById('footerFB');
                    if (fl) fl.href = data.fb;
                }
                if (data.yt) {
                    const yl = document.getElementById('footerYT');
                    if (yl) yl.href = data.yt;
                }
                // 5. Stats
                if (data.stat1Value) { const el = document.getElementById('stat1Value'); if(el) el.innerText = data.stat1Value; }
                if (data.stat1Label) { const el = document.getElementById('stat1Label'); if(el) el.innerText = data.stat1Label; }
                if (data.stat2Value) { const el = document.getElementById('stat2Value'); if(el) el.innerText = data.stat2Value; }
                if (data.stat2Label) { const el = document.getElementById('stat2Label'); if(el) el.innerText = data.stat2Label; }
                if (data.stat3Value) { const el = document.getElementById('stat3Value'); if(el) el.innerText = data.stat3Value; }
                if (data.stat3Label) { const el = document.getElementById('stat3Label'); if(el) el.innerText = data.stat3Label; }
                // 5.1 Video
                if (data.videoUrl) {
                    const v = document.getElementById('projectVideo');
                    const vs = document.getElementById('videoSource');
                    if (v && vs && vs.getAttribute('src') !== data.videoUrl) {
                        vs.src = data.videoUrl;
                        v.load();
                    }
                }
                if (data.videoPoster) {
                    const v = document.getElementById('projectVideo');
                    if (v) v.poster = data.videoPoster;
                }
                // 6. Custom CSS
                if (data.customCSS) {
                    let styleTag = document.getElementById('custom-site-css');
                    if (!styleTag) {
                        styleTag = document.createElement('style');
                        styleTag.id = 'custom-site-css';
                        document.head.appendChild(styleTag);
                    }
                    styleTag.textContent = data.customCSS;
                }
                // 7. Custom JS
                if (data.customJS) {
                    try {
                        eval(data.customJS);
                    } catch(e) { console.error("Custom JS Error:", e); }
                }
                // 8. Hotspots - Skip to keep static HTML hotspots
                // if (data.hotspots && Array.isArray(data.hotspots)) {
                //     const core = document.querySelector('.machine-core');
                //     if (core) {
                //         const existingHotspots = core.querySelectorAll('.hotspot');
                //         existingHotspots.forEach(h => h.remove());
                //         data.hotspots.forEach(hs => {
                //             const h = document.createElement('div');
                //             h.className = `hotspot ${hs.id}`;
                //             h.dataset.title = hs.title;
                //             h.style.cssText = hs.style || '';
                //             core.appendChild(h);
                //         });
                //     }
                // }
                // 9. SEO - Page Title
                if (data.seoTitle) {
                    const t = document.getElementById('pageTitle');
                    if (t) t.innerText = data.seoTitle;
                }
                // 10. SEO - Meta Tags
                if (data.seoDescription) {
                    const el = document.getElementById('metaDescription');
                    if (el) el.setAttribute('content', data.seoDescription);
                    const og = document.getElementById('ogDescription');
                    if (og) og.setAttribute('content', data.seoDescription);
                    const tw = document.getElementById('twitterDescription');
                    if (tw) tw.setAttribute('content', data.seoDescription);
                }
                if (data.seoKeywords) {
                    const el = document.getElementById('metaKeywords');
                    if (el) el.setAttribute('content', data.seoKeywords);
                }
                if (data.ogImage) {
                    const og = document.getElementById('ogImage');
                    if (og) og.setAttribute('content', data.ogImage);
                    const tw = document.getElementById('twitterImage');
                    if (tw) tw.setAttribute('content', data.ogImage);
                }
                // 11. SEO - Title tags
                if (data.seoTitle) {
                    const og = document.getElementById('ogTitle');
                    if (og) og.setAttribute('content', data.seoTitle);
                    const tw = document.getElementById('twitterTitle');
                    if (tw) tw.setAttribute('content', data.seoTitle);
                }
                // 12. Contact Section
                if (data.contactEmail) {
                    const ce = document.getElementById('contactEmail');
                    if (ce) ce.innerText = data.contactEmail;
                }
                if (data.contactPhone) {
                    const cp = document.getElementById('contactPhone');
                    if (cp) cp.innerText = data.contactPhone;
                }
                if (data.contactAddress) {
                    const ca = document.getElementById('contactAddress');
                    if (ca) ca.innerText = data.contactAddress;
                }
                // 13. Library Password Hash
                if (data.libraryPassword) {
                    window.LIBRARY_PASSWORD_HASH = data.libraryPassword;
                }
                // 14. App Download URL
                if (data.appUrl) {
                    window.appUrl = data.appUrl;
                    if (!localStorage.getItem('appBannerDismissed')) {
                        const banner = document.getElementById('appBanner');
                        if (banner) { banner.style.display = 'flex'; setTimeout(() => banner.classList.add('show'), 100); }
                    }
                }
                // 15. Legal Links
                if (data.privacyUrl) {
                    const el = document.getElementById('privacyLink');
                    if (el) el.href = data.privacyUrl;
                }
                if (data.termsUrl) {
                    const el = document.getElementById('termsLink');
                    if (el) el.href = data.termsUrl;
                }
                if (data.sitemapUrl) {
                    const el = document.getElementById('sitemapLink');
                    if (el) el.href = data.sitemapUrl;
                }
            }
        }, error => {
            console.log("Settings listener error:", error);
        });
        // Helper: set innerText if element exists
        function setText(id, val) { if (val) { const el = document.getElementById(id); if (el) el.innerText = val; } }
        // Shredder Content Listener
        db.collection('settings').doc('shredder').onSnapshot(doc => {
            if (!doc.exists) return;
            const d = doc.data();
            // Texts
            if (d.texts) {
                setText('shredderBadgeText', d.texts.badge);
                setText('shredderDetailsTitle', d.texts.detailsTitle);
                setText('shredderHeroDesc', d.texts.desc);
                setText('shredderSubtitleEl', d.texts.subtitle);
                setText('shredderTitleEl', d.texts.title);
                setText('shredderDescEl', d.texts.desc);
                setText('shredderProcessTitleEl', d.texts.processTitle);
                setText('shredderProcessDescEl', d.texts.processDesc);
                setText('shredderSpeedLbl', d.texts.speedLabel);
                setText('shredderCapacityLbl', d.texts.capacityLabel);
                setText('shredderPowerLbl', d.texts.powerLabel);
            }
            // Stats values
            if (d.speed) setText('shredderSpeedValue', d.speed);
            if (d.capacity) setText('shredderCapacityValue', d.capacity);
            if (d.power) setText('shredderPowerValue', d.power);
            if (d.size) setText('shredderSizeValue', d.size);
            if (d.blades) setText('shredderBladesValue', d.blades);
            if (d.motor) setText('shredderMotorValue', d.motor);
            // Video
            if (d.video) {
                const vSrc = document.getElementById('shredderVideoSource');
                const vEl = document.getElementById('shredderVideo');
                if (d.video.src && vSrc) { vSrc.src = d.video.src; if (vEl) vEl.load(); }
                if (d.video.poster && vEl) vEl.poster = d.video.poster;
            }
            // Features
            if (d.features && Array.isArray(d.features)) {
                d.features.forEach((f, i) => {
                    const idx = i + 1;
                    const iconEl = document.getElementById(`shredderF${idx}Icon`);
                    const titleEl = document.getElementById(`shredderF${idx}Title`);
                    const descEl = document.getElementById(`shredderF${idx}Desc`);
                    if (f.icon && iconEl) iconEl.className = f.icon;
                    if (f.title && titleEl) titleEl.innerText = f.title;
                    if (f.desc && descEl) descEl.innerText = f.desc;
                });
            }
        });
        // Machine Content Listener
        db.collection('settings').doc('machine').onSnapshot(doc => {
            if (!doc.exists) return;
            const d = doc.data();
            if (d.texts) {
                setText('machineBadgeText', d.texts.badge);
                setText('machineDetailsTitle', d.texts.detailsTitle);
                setText('machineHeroDesc', d.texts.heroDesc);
                setText('machineSubtitleEl', d.texts.subtitle);
                setText('machineTitleEl', d.texts.title);
                setText('machineDescEl', d.texts.desc);
            }
            if (d.processSteps && Array.isArray(d.processSteps)) {
                d.processSteps.forEach((s, i) => {
                    const idx = i + 1;
                    setText(`machineStep${idx}Title`, s.title);
                    setText(`machineStep${idx}Desc`, s.desc);
                });
            }
        });
    }
    // 9. Back to Top Button
    const backToTopBtn = document.getElementById('backToTop');
    if (backToTopBtn) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 300) {
                backToTopBtn.classList.add('visible');
            } else {
                backToTopBtn.classList.remove('visible');
            }
        });
        backToTopBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }
    
    // 9b. Mobile Navigation - Active State on Scroll
    if (window.innerWidth <= 900) {
        const mobileNavItems = document.querySelectorAll('.mobile-nav-item');
        const sections = ['home', 'overview', 'machine', 'shredder', 'team', 'users-section', 'gallery', 'blog', 'roadmap', 'library', 'contact'];
        
        function updateMobileNav() {
            let currentSection = 'home';
            const scrollPos = window.scrollY + 150;
            
            for (const sectionId of sections) {
                const section = document.getElementById(sectionId);
                if (section) {
                    const sectionTop = section.offsetTop;
                    const sectionHeight = section.offsetHeight;
                    if (scrollPos >= sectionTop && scrollPos < sectionTop + sectionHeight) {
                        currentSection = sectionId;
                        break;
                    }
                }
            }
            
            mobileNavItems.forEach(item => {
                item.classList.remove('active');
                if (item.dataset.section === currentSection) {
                    item.classList.add('active');
                }
            });
        }
        
        window.addEventListener('scroll', updateMobileNav);
        window.addEventListener('load', updateMobileNav);
    }
    // 10. Toast Notifications System
    window.showToast = function(message, type = 'info', duration = 4000) {
        const container = document.getElementById('toastContainer');
        if (!container) return;
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        const icons = {
            success: 'ri-check-line',
            error: 'ri-error-warning-line',
            warning: 'ri-alert-line',
            info: 'ri-information-line'
        };
        toast.innerHTML = `
            <i class="toast-icon ri ${icons[type]}"></i>
            <span class="toast-message">${message}</span>
            <button class="toast-close"><i class="ri-close-line"></i></button>
        `;
        container.appendChild(toast);
        const closeBtn = toast.querySelector('.toast-close');
        closeBtn.addEventListener('click', () => removeToast(toast));
        if (duration > 0) {
            setTimeout(() => removeToast(toast), duration);
        }
    };
function removeToast(toast) {
        toast.style.animation = 'slideOut 0.3s ease-out forwards';
        setTimeout(() => toast.remove(), 300);
    }

    // 11. User Authentication System
    let currentUser = null;
    let userData = null;

    // Check auth state on page load
    if (typeof firebase !== 'undefined' && firebase.auth) {
        firebase.auth().onAuthStateChanged(async (user) => {
            currentUser = user;
            const currentPage = window.location.pathname.split('/').pop() || 'index.html';
            const protectedPages = ['profile.html', 'dashboard.html'];
            if (user) {
                // User is logged in
                await loadUserData(user.uid);
                updateSidebarForLoggedIn(user);
            } else {
                // User is logged out - redirect only on protected pages
                if (protectedPages.includes(currentPage)) {
                    window.location.href = 'register.html';
                    return;
                }
                updateSidebarForLoggedOut();
            }
        });
    }

    async function loadUserData(uid) {
        if (!db) return;
        try {
            const userDoc = await db.collection('users').doc(uid).get();
            if (userDoc.exists) {
                userData = userDoc.data();
            }
        } catch (e) {
            console.error('Error loading user data:', e);
        }
    }

    function updateSidebarForLoggedIn(user) {
        const userSection = document.getElementById('sidebarUserSection');
        const authSection = document.getElementById('sidebarAuthSection');
        const logoutBtn = document.getElementById('sidebarLogout');
        
        if (userSection) userSection.style.display = 'block';
        if (authSection) authSection.style.display = 'none';
        if (logoutBtn) logoutBtn.style.display = 'flex';
        
        // Update user info
        const userName = document.getElementById('sidebarUserName');
        const userEmail = document.getElementById('sidebarUserEmail');
        const userAvatar = document.getElementById('sidebarUserAvatar');
        
        if (userName) userName.textContent = userData?.name || user.displayName || user.email.split('@')[0];
        if (userEmail) userEmail.textContent = user.email;
        
        if (userAvatar) {
            if (userData?.photoURL || user.photoURL) {
                userAvatar.innerHTML = `<img src="${userData?.photoURL || user.photoURL}" alt="Profile">`;
            } else {
                userAvatar.innerHTML = '<i class="ri-user-line"></i>';
            }
        }
    }

    function updateSidebarForLoggedOut() {
        const userSection = document.getElementById('sidebarUserSection');
        const authSection = document.getElementById('sidebarAuthSection');
        const logoutBtn = document.getElementById('sidebarLogout');
        
        if (userSection) userSection.style.display = 'none';
        if (authSection) authSection.style.display = 'flex';
        if (logoutBtn) logoutBtn.style.display = 'none';
    }

    // Open user profile modal
    window.openUserProfileModal = function() {
        const modal = document.getElementById('userProfileModal');
        if (!modal || !currentUser) return;
        
        // Populate current data
        const nameInput = document.getElementById('editUserName');
        const phoneInput = document.getElementById('editUserPhone');
        const emailInput = document.getElementById('editUserEmail');
        const avatarDiv = document.getElementById('profileEditAvatar');
        
        if (nameInput) nameInput.value = userData?.name || currentUser.displayName || '';
        if (phoneInput) phoneInput.value = userData?.phone || '';
        if (emailInput) emailInput.value = currentUser.email || '';
        
        if (avatarDiv) {
            if (userData?.photoURL || currentUser.photoURL) {
                avatarDiv.innerHTML = `<img src="${userData?.photoURL || currentUser.photoURL}" alt="Profile">`;
            } else {
                avatarDiv.innerHTML = '<i class="ri-user-line"></i>';
            }
        }
        
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    // Close user profile modal
    window.closeUserProfileModal = function() {
        const modal = document.getElementById('userProfileModal');
        if (modal) modal.classList.remove('active');
        document.body.style.overflow = 'auto';
        
        // Reset file input
        const fileInput = document.getElementById('editProfileImage');
        if (fileInput) fileInput.value = '';
    }

    // Preview new profile image
    document.getElementById('editProfileImage')?.addEventListener('change', function(e) {
        const file = e.target.files[0];
        const avatarDiv = document.getElementById('profileEditAvatar');
        if (file && avatarDiv) {
            const reader = new FileReader();
            reader.onload = function(e) {
                avatarDiv.innerHTML = `<img src="${e.target.result}" alt="Profile">`;
            };
            reader.readAsDataURL(file);
        }
    });

    // Save user profile
    window.saveUserProfile = async function() {
        if (!currentUser || !db) return;
        
        const name = document.getElementById('editUserName').value.trim();
        const phone = document.getElementById('editUserPhone').value.trim();
        const fileInput = document.getElementById('editProfileImage');
        const messageDiv = document.getElementById('profileEditMessage');
        
        if (!name) {
            messageDiv.textContent = 'يرجى إدخال الاسم';
            messageDiv.className = 'profile-edit-message error';
            return;
        }
        
        messageDiv.textContent = 'جاري الحفظ...';
        messageDiv.className = 'profile-edit-message';
        messageDiv.style.display = 'block';
        
        try {
            let photoURL = userData?.photoURL;
            
            // Upload new image to Supabase - user-profiles folder
            if (fileInput?.files[0] && typeof supabase !== 'undefined') {
                const file = fileInput.files[0];
                const fileName = `${Date.now()}_profile.jpg`;
                
                // Compress image first
                const compressedBlob = await new Promise((resolve) => {
                    const reader = new FileReader();
                    reader.readAsDataURL(file);
                    reader.onload = (ev) => {
                        const img = new Image();
                        img.src = ev.target.result;
                        img.onload = () => {
                            const canvas = document.createElement('canvas');
                            const ctx = canvas.getContext('2d');
                            const scale = img.width > 800 ? 800 / img.width : 1;
                            canvas.width = img.width * scale;
                            canvas.height = img.height * scale;
                            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                            canvas.toBlob(resolve, 'image/jpeg', 0.7);
                        };
                    };
                });
                
                // Try user-profiles bucket first, fallback to acd-uploads
                let uploadSuccess = false;
                
                try {
                    const { data, error } = await supabaseClient.storage
                        .from('user-profiles')
                        .upload(`${currentUser.uid}/${fileName}`, compressedBlob);
                    
                    if (!error && data) {
                        const { data: publicUrlData } = supabaseClient.storage
                            .from('user-profiles')
                            .getPublicUrl(`${currentUser.uid}/${fileName}`);
                        photoURL = publicUrlData.publicUrl;
                        uploadSuccess = true;
                    }
                } catch (e) {
                    console.log('user-profiles bucket not available, using acd-uploads');
                }
                
                // Fallback to acd-uploads if user-profiles doesn't exist
                if (!uploadSuccess) {
                    const { data, error } = await supabaseClient.storage
                        .from('acd-uploads')
                        .upload(`user-profiles/${currentUser.uid}/${fileName}`, compressedBlob);
                    
                    if (!error && data) {
                        const { data: publicUrlData } = supabaseClient.storage
                            .from('acd-uploads')
                            .getPublicUrl(`user-profiles/${currentUser.uid}/${fileName}`);
                        photoURL = publicUrlData.publicUrl;
                    }
                }
            }
            
            // Update Firestore
            await db.collection('users').doc(currentUser.uid).update({
                name: name,
                phone: phone,
                photoURL: photoURL,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            // Update Firebase auth profile
            if (photoURL) {
                await currentUser.updateProfile({ photoURL: photoURL });
            }
            
            // Update local data
            userData = { ...userData, name, phone, photoURL };
            
            // Update sidebar
            updateSidebarForLoggedIn(currentUser);
            
            messageDiv.textContent = 'تم حفظ التغييرات بنجاح!';
            messageDiv.className = 'profile-edit-message success';
            
            setTimeout(() => {
                closeUserProfileModal();
            }, 1500);
        } catch (error) {
            console.error('Error saving profile:', error);
            messageDiv.textContent = 'حدث خطأ أثناء الحفظ';
            messageDiv.className = 'profile-edit-message error';
        }
    }

    // Logout function
    window.logoutUser = async function() {
        try {
            await firebase.auth().signOut();
            window.location.href = 'login.html';
        } catch (error) {
            console.error('Logout error:', error);
        }
    }
});


