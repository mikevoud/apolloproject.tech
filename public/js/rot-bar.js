/* Γραμμή χρόνου για τις καρτέλες που εναλλάσσονται στις live οθόνες.
   RTB('rot', 15000): λεπτή μπάρα στο κάτω μέρος του πλαισίου της καρτέλας #rot· γεμίζει σε 15 δευτ. και ξεκινά
   από την αρχή κάθε φορά που αλλάζει η ενεργή καρτέλα (παιδί με class "on"). Χρώματα: γαλάζιο → πορτοκαλί Victron. */
(function () {
  var css = '.rtbar{position:absolute;left:0;right:0;bottom:0;height:4px;background:#0a172980;border-radius:0 0 8px 8px;overflow:hidden;pointer-events:none;z-index:5}' +
    '.rtbar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#38bdf8,#ff7420)}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  window.RTB = function (id, ms) {
    var box = document.getElementById(id); if (!box) return;
    var host = box.parentElement;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    var bar = document.createElement('div'); bar.className = 'rtbar'; bar.innerHTML = '<i></i>'; host.appendChild(bar);
    var fill = bar.firstChild, cur = null;
    function restart() {
      fill.style.transition = 'none'; fill.style.width = '0'; fill.getBoundingClientRect();
      fill.style.transition = 'width ' + ms + 'ms linear'; fill.style.width = '100%';
    }
    function check() {
      var on = null; for (var i = 0; i < box.children.length; i++) if (box.children[i].classList.contains('on')) { on = box.children[i]; break; }
      if (on && on !== cur) { cur = on; restart(); }
    }
    new MutationObserver(check).observe(box, { subtree: true, attributes: true, attributeFilter: ['class'] });
    check();
  };
})();
