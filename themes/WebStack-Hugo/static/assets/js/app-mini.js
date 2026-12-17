(function($){
    $(document).ready(function(){
        intoSearch();
        stickFooter();
        // 卡片共用悬浮事件，首次悬停时才初始化该卡片的简介。
        $('#content').tooltip({
            selector: 'a.card[data-toggle="tooltip"]',
            trigger: 'hover'
        });
    });

    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(stickFooter, 200);
    });

    function stickFooter(){
        $('.main-footer').attr('style','');
        if($('.main-footer').hasClass('text-xs')){
            var win_height = $(window).height(),
                footer_height = $('.main-footer').outerHeight(true),
                main_content_height = $('.main-footer').position().top + footer_height;

            if(win_height > main_content_height - parseInt($('.main-footer').css('marginTop'),10)){
                $('.main-footer').css({
                    marginTop:win_height - main_content_height
                });
            }
        }
    }

    // 每个分区只关联一个实际入口。带子菜单的父链接与第一项共用锚点。
    function initSidebar() {
        const nav = document.getElementById('sidebar');
        const toggle = document.getElementById('mini-button');
        const items = nav?.querySelectorAll('.sidebar-item') || [];
        const sections = [];
        for (const item of items) {
            const parent = item.firstElementChild;
            parent.setAttribute('aria-label', parent.querySelector('span').textContent);
            const children = item.querySelectorAll('ul a');
            for (const link of children.length ? children : [parent]) {
                const anchor = document.getElementById(link.hash.slice(1));
                const group = anchor?.closest('.site-group');
                if (group) sections.push({item, link, group});
            }
        }

        // 只在停留时显示浮层。每个分类首次打开时复制一次，后续复用。
        const panels = new Map();
        const popup = document.createElement('div');
        popup.className = 'sidebar-popup second sidebar-menu-inner text-sm';
        popup.hidden = true;
        if (items.length) document.body.append(popup);
        let hoverTimer, current;
        function closePopup() {
            clearTimeout(hoverTimer);
            popup.hidden = true;
        }
        function syncPopup() {
            if (popup.hidden) return;
            for (const link of popup.querySelectorAll('a')) {
                if (link.hash === current?.link.hash && !link.classList.contains('change-href')) {
                    link.setAttribute('aria-current', 'location');
                } else link.removeAttribute('aria-current');
            }
        }
        function openPopup(item) {
            if (!nav.classList.contains('mini-sidebar')) return;
            if (!panels.has(item)) {
                const panel = document.createElement('div');
                for (const child of item.children) panel.append(child.cloneNode(true));
                panels.set(item, panel);
            }
            const panel = panels.get(item);
            if (popup.firstElementChild !== panel) popup.replaceChildren(panel);
            popup.hidden = false;
            syncPopup();
            const row = item.getBoundingClientRect();
            const top = Math.max(4, Math.min(row.top + 2, window.innerHeight - popup.offsetHeight - 6));
            popup.style.top = top + 'px';
            popup.style.setProperty('--arrow-y', (row.top + row.height / 2 - top - 8) + 'px');
        }
        function leave() {
            clearTimeout(hoverTimer);
            hoverTimer = setTimeout(closePopup, 170);
        }
        for (const item of items) {
            item.addEventListener('mouseenter', () => {
                if (!nav.classList.contains('mini-sidebar')) return;
                clearTimeout(hoverTimer);
                hoverTimer = setTimeout(() => openPopup(item), 100);
            });
            item.addEventListener('mouseleave', leave);
        }
        popup.addEventListener('mouseenter', () => clearTimeout(hoverTimer));
        popup.addEventListener('mouseleave', leave);
        nav?.querySelector('.sidebar-menu')?.addEventListener('scroll', closePopup, {passive: true});
        window.addEventListener('blur', closePopup);
        $('#search-modal').on('show.bs.modal', closePopup);

        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        const desktop = window.matchMedia('(min-width: 768px)');
        function setExpanded(expanded) {
            closePopup();
            toggle.checked = expanded;
            nav.classList.toggle('mini-sidebar', !expanded && desktop.matches);
            $(nav).stop(true).animate({width: expanded ? 170 : 60}, reduced.matches ? 0 : 200);
            $(nav).find('.sidebar-item').removeClass('sidebar-show')
                .children('ul').stop(true, true).removeAttr('style');
        }
        if (nav && toggle) {
            toggle.addEventListener('change', () => setExpanded(toggle.checked));
            desktop.addEventListener('change', () => setExpanded(false));
        }
        $(nav).on('click', '.sidebar-item > a', function() {
            if (nav.classList.contains('mini-sidebar')) return;
            const row = $(this).parent();
            const time = reduced.matches ? 0 : 180;
            row.siblings('.sidebar-show').removeClass('sidebar-show')
                .children('ul').stop(true, true).slideUp(time);
            const sub = row.children('ul');
            if (sub.length) {
                sub.stop(true, true).slideToggle(time);
                row.toggleClass('sidebar-show');
            }
        });

        // 滚动时只读分区位置，不遍历书签。样式仅在当前分类变化时更新。
        function mark(section) {
            if (section === current) return;
            current?.item.classList.remove('is-current');
            current?.link.removeAttribute('aria-current');
            current = section;
            current?.item.classList.add('is-current');
            current?.link.setAttribute('aria-current', 'location');
            syncPopup();
        }

        const page = document.scrollingElement || document.documentElement;
        const offset = 90;
        let frame, jumping = false, atEnd, scrolled;
        function update() {
            frame = 0;
            const belowHeader = page.scrollTop >= 50;
            if (belowHeader !== scrolled) {
                scrolled = belowHeader;
                $('.big-header-banner').toggleClass('header-bg', scrolled);
                const button = $('#go-to-up').stop(true, true);
                if (scrolled) button.fadeIn(180);
                else button.fadeOut(120);
            }
            if (jumping) return;
            const bottom = page.scrollTop > 0 && page.scrollTop + page.clientHeight >= page.scrollHeight - 1;
            // 大屏上最后几个分类可能共用同一滚动终点，优先保留刚点击的分类。
            if (bottom && atEnd) return mark(atEnd);
            atEnd = null;
            let active;
            for (const section of sections) {
                if (section.group.hidden) continue;
                if (!bottom && active && section.group.getBoundingClientRect().top > offset + 12) break;
                active = section;
            }
            mark(active);
        }
        function schedule() {
            if (!frame) frame = requestAnimationFrame(update);
        }
        function interrupt() {
            if (!jumping) return;
            $(page).stop(true);
            jumping = false;
            atEnd = null;
            schedule();
        }
        function refresh() {
            interrupt();
            atEnd = null;
            schedule();
        }
        function jump(section) {
            interrupt();
            const max = page.scrollHeight - page.clientHeight;
            const y = section ? section.group.getBoundingClientRect().top + page.scrollTop - offset : 0;
            const target = Math.max(0, Math.min(max, y));
            const distance = Math.abs(target - page.scrollTop);
            const duration = distance <= window.innerHeight ? 175 : 300;
            atEnd = section && target === max ? section : null;
            if (section) mark(section);
            if (reduced.matches || distance < 2) {
                page.scrollTop = target;
                schedule();
                return;
            }
            jumping = true;
            $(page).animate({scrollTop: target}, duration, 'swing', () => {
                jumping = false;
                schedule();
            });
        }
        $(document).on('click', 'a.smooth', function(event) {
            const section = sections.find(entry => entry.link.hash === this.hash);
            if (!section) return;
            event.preventDefault();
            // 父分类点击后仍可直接向右移动，继续选择子分类。
            if (!this.classList.contains('change-href')) closePopup();
            jump(section);
        });
        $('.go-up').on('click', () => jump(null));
        for (const type of ['wheel', 'touchstart', 'pointerdown']) {
            window.addEventListener(type, interrupt, {passive: true, capture: true});
        }
        window.addEventListener('keydown', event => {
            if (event.key === 'Escape') closePopup();
            if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Escape'].includes(event.key)) interrupt();
        });
        window.addEventListener('scroll', schedule, {passive: true});
        window.addEventListener('resize', () => { closePopup(); refresh(); });
        window.addEventListener('pageshow', refresh);
        schedule();
        return refresh;
    }
    const refreshSidebar = initSidebar();

    // 仅在第一次站内查询时读取现有卡片，后续输入直接复用索引。
    const topField = document.getElementById('search-text');
    const modalField = document.getElementById('m_search-text');
    const summary = document.getElementById('local-summary');
    const suggestions = document.getElementById('local-suggestions');
    let localMode = false;
    let localIndex;

    function normalizeText(value) {
        return value.normalize('NFKC').toLowerCase().trim();
    }

    function buildIndex() {
        return Array.from(document.querySelectorAll('#content .site-group'), group => {
            const section = group.querySelector('h4').textContent.trim();
            const categories = group.dataset.category + ' ' + section;
            const cards = Array.from(group.querySelectorAll('.url-card'), card => {
                const link = card.querySelector('a.card');
                const title = link.querySelector('strong').textContent.trim();
                const hint = link.querySelector('p').textContent;
                const text = normalizeText([title, link.hostname, hint, categories].join(' '));
                const ai = text.includes('人工智能') || /(^|[^a-z])ai([^a-z]|$)/.test(text);
                const mail = normalizeText(title).includes('mail') ? ' 邮箱' : '';
                return {card, title, link, section, ai, text: text + mail};
            });
            return {group, cards};
        });
    }

    function findSites(value, updatePage) {
        const query = normalizeText(value);
        if (!localIndex && !query) return [];
        if (!localIndex) localIndex = buildIndex();
        const terms = query ? query.split(/\s+/) : [];
        const matches = [];
        for (const {group, cards} of localIndex) {
            const before = matches.length;
            for (const site of cards) {
                const match = terms.every(word => word === 'ai' ? site.ai : site.text.includes(word));
                if (match) matches.push(site);
                if (updatePage) site.card.hidden = !match;
            }
            if (updatePage) group.hidden = !!query && matches.length === before;
        }
        return matches;
    }

    const modal = document.getElementById('search-modal');
    const resultList = document.getElementById('bookmark-results');
    const resultCount = document.getElementById('bookmark-count');
    let temporary = null;
    let pageLinks = [];
    let selected = null;

    function resetSelection() {
        if (!selected) return;
        selected.link.classList.remove('bookmark-selected');
        if (selected.field === modalField) {
            selected.link.setAttribute('aria-selected', 'false');
            modalField.removeAttribute('aria-activedescendant');
        } else {
            summary.querySelector('span').textContent = '找到 ' + pageLinks.length + ' 个网站';
        }
        selected = null;
    }

    function moveSelection(field, step) {
        const popup = field === modalField;
        const links = popup ? resultList.children : pageLinks;
        if (!links.length) return;
        const old = selected && selected.field === field ? selected.index : (step > 0 ? -1 : links.length);
        const index = Math.max(0, Math.min(old + step, links.length - 1));
        resetSelection();
        const link = links[index];
        selected = {field, index, link};
        link.classList.add('bookmark-selected');
        if (popup) {
            link.setAttribute('aria-selected', 'true');
            field.setAttribute('aria-activedescendant', link.id);
        } else {
            summary.querySelector('span').textContent =
                (index + 1) + ' / ' + links.length + ' · ' + link.querySelector('strong').textContent;
        }
        link.scrollIntoView({block: 'nearest', inline: 'nearest'});
    }

    function filterPage(value) {
        resetSelection();
        const matches = findSites(value, true);
        refreshSidebar();
        pageLinks = value.trim() ? matches.map(site => site.link) : [];
        summary.hidden = !value.trim();
        summary.querySelector('span').textContent = summary.hidden ? '' :
            matches.length ? '找到 ' + matches.length + ' 个网站' : '没有匹配的网站，试试其他关键词';
    }

    // 显示区域可滚动，按书签原始顺序遍历全部结果。
    function suggest(value) {
        resetSelection();
        resultList.replaceChildren();
        resultCount.textContent = '';
        suggestions.hidden = !value.trim();
        if (localMode || temporary) {
            modalField.setAttribute('role', 'combobox');
            modalField.setAttribute('aria-autocomplete', 'list');
            modalField.setAttribute('aria-controls', resultList.id);
            modalField.setAttribute('aria-expanded', String(!suggestions.hidden));
        } else {
            for (const attr of ['role', 'aria-controls', 'aria-autocomplete', 'aria-expanded']) {
                modalField.removeAttribute(attr);
            }
        }
        if (suggestions.hidden) return;
        const matches = findSites(value, false);
        resultCount.textContent = matches.length
            ? '找到 ' + matches.length + ' 个网站' + (temporary ? '' : '，未选中时按回车在首页查看')
            : '没有匹配的网站，试试其他关键词';
        const items = document.createDocumentFragment();
        for (const [index, site] of matches.entries()) {
            const link = document.createElement('a');
            link.id = 'bookmark-option-' + index;
            link.setAttribute('role', 'option');
            link.setAttribute('aria-selected', 'false');
            link.tabIndex = -1;
            link.href = site.link.href;
            link.target = '_blank';
            link.rel = 'noopener';
            link.className = 'bookmark-option';
            const title = document.createElement('span');
            title.className = 'text-truncate';
            title.textContent = site.title;
            const category = document.createElement('small');
            category.textContent = site.section;
            link.append(title, category);
            items.append(link);
        }
        resultList.append(items);
        resultList.scrollTop = 0;
    }

    function clearFilter() {
        topField.value = modalField.value = '';
        filterPage('');
        suggest('');
    }

    // 临时入口只借用弹窗，既不勾选搜索引擎也不写入 searchlist。
    function openBookmarks() {
        if (!temporary) {
            temporary = {
                value: modalField.value,
                hint: modalField.placeholder,
                focus: document.activeElement,
                fade: modal.classList.contains('fade')
            };
            // 快捷弹窗立即聚焦，不让紧接着输入的字符落入原搜索框。
            modal.classList.remove('fade');
            modal.classList.add('bookmark-quick');
            modalField.value = '';
            modalField.placeholder = '搜索书签名称、域名或分类';
            suggest('');
        }
        if (modal.classList.contains('show')) modalField.focus();
        else $('#search-modal').modal('show');
    }

    function searchShortcut(event) {
        if (event.defaultPrevented || event.isComposing || event.keyCode === 229 ||
            event.altKey || event.metaKey || event.shiftKey) return;
        const quick = event.ctrlKey && (event.code === 'Slash' || event.key === '/');
        if (!quick && (event.ctrlKey || event.key !== '/')) return;
        const target = event.target;
        if ((target.isContentEditable || target.matches?.('input, textarea, select')) &&
            !(quick && (target === topField || target === modalField))) return;
        event.preventDefault();
        if (event.repeat) return;
        if (quick) {
            openBookmarks();
        } else if (modal.classList.contains('show')) {
            modalField.focus();
        } else {
            const rect = topField.getBoundingClientRect();
            const center = rect.top + rect.height / 2;
            if (center >= 0 && center <= window.innerHeight) topField.focus();
            else $('#search-modal').modal('show');
        }
    }

    if (topField && modalField && summary && suggestions && resultList && resultCount && modal) {
        document.addEventListener('keydown', searchShortcut);
        for (const field of [topField, modalField]) {
            const popup = field === modalField;
            const active = () => localMode || (popup && temporary);
            const refresh = () => {
                if (!active()) return;
                if (popup) suggest(field.value);
                else {
                    if (selected && field.getBoundingClientRect().top < 74) field.scrollIntoView({block: 'center'});
                    filterPage(field.value);
                }
            };
            field.addEventListener('input', event => {
                if (!event.isComposing) refresh();
            });
            field.addEventListener('compositionstart', resetSelection);
            field.addEventListener('compositionend', refresh);
            field.addEventListener('blur', resetSelection);
            field.addEventListener('keydown', event => {
                if (event.isComposing || event.keyCode === 229) {
                    // 中文输入法选词期间，Esc 只交给输入法，避免 Bootstrap 关闭弹窗。
                    if (event.key === 'Escape') event.stopPropagation();
                    return;
                }
                if (!active() || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
                if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    if (event.repeat) return;
                    if (field.value) {
                        field.value = '';
                        refresh();
                        if (!popup) topField.scrollIntoView({block: 'center'});
                    } else if (popup) $('#search-modal').modal('hide');
                } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    if (!field.value.trim()) return;
                    event.preventDefault();
                    moveSelection(field, event.key === 'ArrowDown' ? 1 : -1);
                } else if (event.key === 'Enter' && (event.repeat || selected?.field === field)) {
                    event.preventDefault();
                    if (event.repeat) return;
                    const link = selected.link;
                    resetSelection();
                    link.click();
                    if (popup) $('#search-modal').modal('hide');
                }
            });
        }
        summary.querySelector('button').addEventListener('click', () => {
            clearFilter();
            topField.focus();
        });
        // 在侧栏计算锚点坐标之前恢复所有分类。
        document.addEventListener('click', event => {
            if (localMode && !summary.hidden && event.target.closest('a.smooth')) clearFilter();
        }, true);
        $('#search-modal').on('show.bs.modal', () => {
            if (!localMode || temporary) return;
            modalField.value = topField.value;
            suggest(modalField.value);
        }).on('shown.bs.modal', () => modalField.focus())
          .on('hidden.bs.modal', () => {
            const saved = temporary;
            temporary = null;
            suggest('');
            if (!saved) return;
            modal.classList.remove('bookmark-quick');
            if (saved.fade) modal.classList.add('fade');
            modalField.value = saved.value;
            modalField.placeholder = saved.hint;
            saved.focus?.focus({preventScroll: true});
        });
    }

    // 两个入口共用同一搜索引擎，分类直接从对应的单选框推导。
    function selectEngine(id) {
        const choices = Array.from(document.querySelectorAll('.search-group input[type="radio"]'));
        const current = choices.find(input => input.id === id && input.name === 'type')
            || choices.find(input => input.name === 'type' && input.defaultChecked)
            || choices.find(input => input.name === 'type');
        if (!current) return;
        const nextLocal = current.value === '#local';
        const leavingLocal = localMode && !nextLocal;
        localMode = nextLocal;
        if (leavingLocal) clearFilter();

        for (const input of choices) {
            if (input.id !== current.id && input.id !== 'm_' + current.id) continue;
            input.checked = true;
            const root = input.closest('.s-search');
            const group = input.closest('.search-group');
            root.querySelectorAll('.search-group').forEach(item => {
                item.classList.toggle('s-current', item === group);
            });
            root.querySelectorAll('.s-type-list label').forEach(label => {
                label.classList.toggle('active', group.classList.contains(label.dataset.id));
            });
            root.querySelector('.search-key').placeholder = input.dataset.placeholder;
        }
        toTarget($(".s-type-list.big"));
    }

    function intoSearch() {
        let saved;
        try {
            saved = window.localStorage.getItem('searchlist');
        } catch {
            // 禁用本地存储时仍可使用搜索。
        }
        selectEngine(saved);
    }

    $('.hide-type-list .search-group input').on('click', function() {
        const id = this.id.replace(/^m_/, '');
        selectEngine(id);
        try {
            window.localStorage.setItem('searchlist', id);
        } catch {
            // 只在本页保持选择。
        }
        const field = this.closest('.s-search').querySelector('.search-key');
        if (localMode) {
            if (field === topField) filterPage(field.value);
            else suggest(field.value);
        }
        field.focus();
        field.select();
    });

    $(document).on('submit', '.super-search-fm', function(event) {
        event.preventDefault();
        // 快捷弹窗不允许提交给原来选中的外部引擎。
        if (temporary && this.contains(modalField)) return;
        const query = this.querySelector('.search-key').value.trim();
        if (!query) return;
        const engine = this.closest('.s-search').querySelector('.search-group input:checked');
        if (engine && engine.value === '#local') {
            const show = () => {
                topField.value = query;
                filterPage(query);
                window.scrollTo(0, 0);
                topField.focus({preventScroll: true});
            };
            if (this.contains(modalField)) $('#search-modal').one('hidden.bs.modal', show).modal('hide');
            else show();
            return;
        }
        if (engine) window.open(engine.value + encodeURIComponent(query), '_blank', 'noopener');
    });

})(jQuery);

function toTarget(menu){
    var slider = menu.children(".anchor");
    var target = menu.children(".hover").first();

    if(target.length == 0){
        target = menu.find('.active');
    }

    if(target.length > 0){
        slider.css({
            left:target.position().left + target.scrollLeft() + (target.outerWidth()/4) + "px",
            width:target.outerWidth()/2 + "px",
            opacity:"1"
        });
    }else{
        slider.css({
            opacity:"0"
        });
    }
}
