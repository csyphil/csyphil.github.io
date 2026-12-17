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

    var wid = 0;

    $(window).resize(function(){
        clearTimeout(wid);
        wid = setTimeout(go_resize,200);
    });

    function go_resize(){
        stickFooter();
        trigger_resizable(false);
    }

    $(window).scroll(function(){
        if($(this).scrollTop() >= 50){
            $('#go-to-up').fadeIn(200);
            $('.big-header-banner').addClass('header-bg');
        }else{
            $('#go-to-up').fadeOut(200);
            $('.big-header-banner').removeClass('header-bg');
        }
    });

    $('.go-up').click(function(){
        $('body,html').animate({scrollTop:0},500);
        return false;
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

    var isMin = false;

    function trigger_resizable(isNoAnim){
        if(!isMin && $(window).width() > 767.98){
            $('#mini-button').prop('checked',false);
            trigger_lsm_mini(isNoAnim);
            isMin = true;
        }else if($(window).width() < 767.98 && $('#sidebar').hasClass('mini-sidebar')){
            $('#sidebar').removeClass('mini-sidebar');
            isMin = false;
        }
    }

    $('.sidebar-menu-inner a').on('click',function(){
        if(!$('.sidebar-nav').hasClass('mini-sidebar')){
            $(this).parent('li').siblings('li.sidebar-item').children('ul').slideUp(200);

            if($(this).next().css('display') == 'none'){
                $(this).next('ul').slideDown(200);
                $(this).parent('li').addClass('sidebar-show').siblings('li').removeClass('sidebar-show');
            }else{
                $(this).next('ul').slideUp(200);
                $(this).parent('li').removeClass('sidebar-show');
            }
        }
    });

    $('#mini-button').on('click',function(){
        trigger_lsm_mini(false);
    });

    function trigger_lsm_mini(isNoAnim){
        if($('.header-mini-btn input[type="checkbox"]').prop('checked')){
            $('.sidebar-nav').removeClass('mini-sidebar');
            $('.sidebar-menu ul ul').css('display','none');

            if(isNoAnim){
                $('.sidebar-nav').removeClass('animate-nav');
                $('.sidebar-nav').width(220);
            }else{
                $('.sidebar-nav').addClass('animate-nav');
                $('.sidebar-nav').stop().animate({width:170},200);
            }
        }else{
            $('.sidebar-item.sidebar-show').removeClass('sidebar-show');
            $('.sidebar-menu ul').removeAttr('style');
            $('.sidebar-nav').addClass('mini-sidebar');

            $('.sidebar-nav .change-href').each(function(){
                $(this).attr('href',$(this).data('change'));
            });

            if(isNoAnim){
                $('.sidebar-nav').removeClass('animate-nav');
                $('.sidebar-nav').width(60);
            }else{
                $('.sidebar-nav').addClass('animate-nav');
                $('.sidebar-nav').stop().animate({width:60},200);
            }
        }
    }

    $(document).on(
        'mouseover',
        '.mini-sidebar .sidebar-menu ul:first>li,.mini-sidebar .flex-bottom ul:first>li',
        function(){
            var offset = $(this).parents('.flex-bottom').length != 0 ? -3 : 2;

            if($(".sidebar-popup.second").length == 0){
                $("body").append("<div class='second sidebar-popup sidebar-menu-inner text-sm'><div></div></div>");
            }

            $(".sidebar-popup.second>div").html($(this).html());
            $(".sidebar-popup.second").show();

            var top = $(this).offset().top - $(window).scrollTop() + offset;
            var d = $(window).height() - $(".sidebar-popup.second>div").height();

            if(d - top <= 0){
                top = d >= 0 ? d - 8 : 0;
            }

            $(".sidebar-popup.second").stop().animate({"top":top},50);
        }
    );

    $(document).on(
        'mouseleave',
        '.mini-sidebar .sidebar-menu ul:first, .mini-sidebar .slimScrollBar,.second.sidebar-popup',
        function(){
            $(".sidebar-popup.second").hide();
        }
    );

    $(document).on(
        'mouseover',
        '.mini-sidebar .slimScrollBar,.second.sidebar-popup',
        function(){
            $(".sidebar-popup.second").show();
        }
    );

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

    function filterPage(value) {
        const count = findSites(value, true).length;
        summary.hidden = !value.trim();
        summary.querySelector('span').textContent = summary.hidden ? '' :
            count ? '找到 ' + count + ' 个网站' : '没有匹配的网站，试试其他关键词';
    }

    // 弹窗先展示候选，按回车才筛选页面，避免打字时滚动位置跳动。
    function suggest(value) {
        suggestions.replaceChildren();
        suggestions.hidden = !value.trim();
        if (suggestions.hidden) return;
        const matches = findSites(value, false);
        const label = document.createElement('div');
        label.className = 'text-muted text-sm mb-2';
        label.textContent = matches.length
            ? '找到 ' + matches.length + ' 个网站，按回车在首页查看'
            : '没有匹配的网站，试试其他关键词';
        suggestions.append(label);
        for (const site of matches.slice(0, 5)) {
            const link = document.createElement('a');
            link.href = site.link.href;
            link.target = '_blank';
            link.rel = 'noopener';
            link.className = 'd-block text-truncate py-1';
            link.textContent = site.title + ' · ' + site.section;
            suggestions.append(link);
        }
    }

    function clearFilter() {
        topField.value = modalField.value = '';
        filterPage('');
        suggest('');
    }

    if (topField && modalField && summary && suggestions) {
        for (const field of [topField, modalField]) {
            const refresh = () => {
                if (!localMode) return;
                if (field === topField) filterPage(field.value);
                else suggest(field.value);
            };
            field.addEventListener('input', event => {
                if (!event.isComposing) refresh();
            });
            field.addEventListener('compositionend', refresh);
            field.addEventListener('keydown', event => {
                if (!localMode || event.key !== 'Escape' || !field.value || event.isComposing) return;
                event.preventDefault();
                event.stopPropagation();
                field.value = '';
                refresh();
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
            if (!localMode) return;
            modalField.value = topField.value;
            suggest(modalField.value);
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
        if (localMode && !nextLocal) clearFilter();
        localMode = nextLocal;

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
