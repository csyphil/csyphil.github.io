(function($){
    $(document).ready(function(){
        intoSearch();
        stickFooter();
        $('[data-toggle="tooltip"]').tooltip({trigger:'hover'});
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

    // 两个入口共用同一搜索引擎，分类直接从对应的单选框推导。
    function selectEngine(id) {
        const choices = Array.from(document.querySelectorAll('.search-group input[type="radio"]'));
        const current = choices.find(input => input.id === id && input.name === 'type')
            || choices.find(input => input.name === 'type' && input.defaultChecked)
            || choices.find(input => input.name === 'type');
        if (!current) return;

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
        this.closest('.s-search').querySelector('.search-key').select();
    });

    $(document).on('submit', '.super-search-fm', function(event) {
        event.preventDefault();
        const query = this.querySelector('.search-key').value.trim();
        if (!query) return;
        const engine = this.closest('.s-search').querySelector('.search-group input:checked');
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
