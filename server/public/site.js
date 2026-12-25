/* site.js — les comportements propres à MultiOutils, posés sur l'interface
   commune de la Passerelle (commun.js : Encre + Commun, chargé avant).
   Aucune fenêtre grise du navigateur : confirmations, questions, menus et
   messages passent par Encre (Encre.confirmer, Encre.toast, Encre.menu,
   Encre.feuille…).
   - Formulaires [data-confirmer] : confirmation intégrée avant l'envoi.
   - Formulaires [data-occupe] (et confirmés) : bouton bloqué jusqu'à la réponse.
   - Boutons « ⋯ » [data-mo-menu] : menu d'actions (gabarit <template>).
   - Clips : Copier, Agrandir, Dossier et étiquettes (avec « Annuler »).
   - Galerie et Clips : choisir plusieurs éléments (bouton ou appui long), puis
     les ranger, les télécharger en un zip ou les supprimer d'un coup.
   - Code QR d'une capture ou d'un clip.
   - Filtres : dans une feuille du bas sur téléphone.
   - Paramètres → Jetons d'API : section dessinée ici (Commun.section).
   La barre (menu, onglets, « Plus ») est dessinée par le hub : rien ici.
   Le service worker, le manifeste et le bouton « Installer » viennent du kit. */
(function () {
  "use strict";

  var E = window.Encre, C = window.Commun;

  /* Appel JSON sur le site (même origine). Les envois portent X-Site: 1. */
  function appel(methode, url, corps) {
    var o = { method: methode, headers: { Accept: "application/json" }, credentials: "same-origin" };
    if (methode !== "GET") o.headers["X-Site"] = "1";
    if (corps !== undefined) { o.headers["Content-Type"] = "application/json"; o.body = JSON.stringify(corps); }
    return fetch(url, o).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (d) {
        if (!r.ok || !d || d.ok === false) throw new Error((d && (d.erreur || d.message)) || "Erreur " + r.status);
        return d;
      });
    }, function () { throw new Error("Pas de réseau : réessaie dans un instant."); });
  }

  /* Même heure que les pages (src/dates.ts) : celle de Paris. */
  function dateFr(iso) {
    var d = new Date(iso);
    if (!iso || isNaN(d)) return "";
    return d.toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  /* ------------------------------------- Paramètres → Jetons d'API */
  /* Section « libre » déclarée par le site (passerelle.ts) : enregistrée ici,
     avant que l'interface commune dessine la page Paramètres. */
  if (C && C.section && E) {
    C.section("jetons", function (el) {
      var esc = E.esc, ic = E.ic;
      var neuf = null;   // le jeton qui vient d'être créé (montré une seule fois)

      function ligne(j) {
        var sous = "Créé le " + dateFr(j.cree) + " · " + (j.utilise ? "dernier usage le " + dateFr(j.utilise) : "jamais utilisé");
        return '<div class="li mo-jeton' + (j.revoque ? " mo-revoque" : "") + '">'
          + '<span class="li-ic">' + ic("key", "s18") + "</span>"
          + '<span class="tx">' + esc(j.nom || "Sans nom") + "<small>" + esc(sous) + "</small></span>"
          + (j.revoque ? '<span class="badge">Révoqué</span>' : "")
          + '<button type="button" class="btn sm ico gh" data-jeton="' + esc(j.id) + '" aria-label="Actions du jeton" title="Actions">' + ic("dots", "s16") + "</button>"
          + "</div>";
      }

      function dessiner(jetons) {
        var actifs = jetons.filter(function (j) { return !j.revoque; }).length;
        el.innerHTML = '<div class="mo-jetons">'
          + (neuf ? '<div class="mo-jeton-neuf"><p class="bandeau-c">' + ic("alert", "s18") + "<span>Jeton « " + esc(neuf.nom)
            + " » créé : copie-le maintenant, il ne sera plus jamais montré.</span></p>"
            + '<div class="copie"><code>' + esc(neuf.jeton) + '</code><button type="button" class="btn sm" data-copier-jeton>' + ic("copy", "s16") + "Copier</button></div></div>" : "")
          + '<form class="mo-jeton-form" data-creer><input class="input" type="text" name="name" maxlength="80" placeholder="Nom (ex. PC bureau)" aria-label="Nom du jeton" autocomplete="off" required>'
          + '<button class="btn pri" type="submit">' + ic("plus", "s18") + "Créer un jeton</button></form>"
          + (jetons.length
            ? '<div><div class="lbl-mono">' + actifs + " actif" + (actifs > 1 ? "s" : "") + " sur " + jetons.length + '</div><div class="liste-r">' + jetons.map(ligne).join("") + "</div></div>"
            : '<div class="vide">' + ic("key") + "<b>Aucun jeton</b><span>Crée-en un pour relier le logiciel PC ou un Raccourci iPhone au site.</span></div>")
          + "</div>";
      }

      function charger() {
        return appel("GET", "/admin/tokens").then(function (d) { dessiner(d.jetons || []); return d.jetons || []; });
      }

      el.innerHTML = '<div class="liste-r"><div class="li"><span class="sk mo-sk"></span></div><div class="li"><span class="sk mo-sk"></span></div></div>';
      var liste = [];
      charger().then(function (l) { liste = l; }).catch(function (e) {
        el.innerHTML = '<div class="vide">' + ic("alert") + "<b>Jetons indisponibles</b><span>" + esc(e.message) + "</span></div>";
      });

      el.addEventListener("submit", function (e) {
        var form = e.target.closest("[data-creer]");
        if (!form) return;
        e.preventDefault();
        var nom = form.elements.name.value.trim();
        if (!nom) { form.elements.name.focus(); return; }
        var btn = form.querySelector('[type="submit"]');
        E.occupe(btn, function () {
          return appel("POST", "/admin/tokens", { name: nom }).then(function (d) {
            neuf = { nom: d.nom, jeton: d.jeton };
            return charger().then(function (l) { liste = l; });
          }).catch(E.toastErr);
        });
      });

      el.addEventListener("click", function (e) {
        if (e.target.closest("[data-copier-jeton]") && neuf) { E.copier(neuf.jeton, e.target.closest("button")); return; }
        var b = e.target.closest("[data-jeton]");
        if (!b) return;
        var j = liste.filter(function (x) { return x.id === b.dataset.jeton; })[0];
        if (!j) return;
        var nom = j.nom || "Sans nom";
        E.menu(b, [
          j.revoque ? null : { icone: "lock", texte: "Révoquer", action: function () {
            E.confirmer("Le logiciel PC ou le Raccourci qui l'utilise ne pourra plus rien envoyer.", { titre: "Révoquer « " + nom + " » ?", ok: "Révoquer", danger: true })
              .then(function (ok) {
                if (!ok) return;
                appel("POST", "/admin/tokens/" + encodeURIComponent(j.id) + "/revoke", {})
                  .then(function () { E.toast("Jeton révoqué."); return charger().then(function (l) { liste = l; }); })
                  .catch(E.toastErr);
              });
          } },
          { icone: "trash", texte: "Supprimer", danger: true, action: function () {
            E.confirmer(j.revoque ? "Il disparaît de la liste." : "Le logiciel PC ou le Raccourci qui l'utilise ne pourra plus rien envoyer, et le jeton disparaît de la liste.",
              { titre: "Supprimer « " + nom + " » ?", ok: "Supprimer", danger: true })
              .then(function (ok) {
                if (!ok) return;
                appel("POST", "/admin/tokens/" + encodeURIComponent(j.id) + "/supprimer", {})
                  .then(function () { E.toast("Jeton supprimé."); neuf = null; return charger().then(function (l) { liste = l; }); })
                  .catch(E.toastErr);
              });
          } },
        ], { titre: nom });
      });
    });
  }

  function demarrer() {
    if (!E) return;
    var $ = E.$, $$ = E.$$;

    /* ---------------------------------------------------- formulaires */
    function bloquer(form, submitter) {
      var btn = submitter || form.querySelector('[type="submit"]');
      if (btn) btn.classList.add("occupe");
    }
    document.addEventListener("submit", function (e) {
      var form = e.target;
      if (!(form instanceof HTMLFormElement) || e.defaultPrevented) return;
      if (form.closest("[data-commun-parametres]")) return;   // écrans communs : gérés par l'interface commune
      var aConfirmer = form.dataset.confirmer !== undefined && !form._confirme;
      if (aConfirmer) {
        e.preventDefault();
        var submitter = e.submitter || null;
        E.confirmer(form.dataset.confirmer, {
          titre: form.dataset.titre || "",
          ok: form.dataset.ok || "Confirmer",
          danger: form.hasAttribute("data-danger"),
        }).then(function (ok) {
          if (!ok) return;
          form._confirme = true;
          if (submitter && form.requestSubmit) form.requestSubmit(submitter);
          else if (form.requestSubmit) form.requestSubmit();
          else form.submit();
        });
        return;
      }
      if (form._envoye) { e.preventDefault(); return; }
      form._envoye = true;
      bloquer(form, e.submitter);
    });
    // Retour arrière (cache du navigateur) : on débloque les boutons.
    addEventListener("pageshow", function () {
      $$("form").forEach(function (f) { f._envoye = false; f._confirme = false; });
      $$(".btn.occupe").forEach(function (b) { b.classList.remove("occupe"); });
    });

    /* ------------------------------------------------ clips : outils */
    /* La liste ne porte que le début des longs textes : la suite se charge
       quand on en a besoin (Copier, Agrandir), une seule fois. */
    function texteComplet(carte) {
      var pre = carte && carte.querySelector("[data-clip]");
      if (!pre) return Promise.reject(new Error("Texte introuvable."));
      if (!pre.hasAttribute("data-long")) return Promise.resolve(pre.textContent || "");
      if (!carte._texte) {
        carte._texte = fetch("/clips/" + encodeURIComponent(carte.dataset.clipId) + "/raw", { credentials: "same-origin" })
          .catch(function () { throw new Error("Pas de réseau : réessaie dans un instant."); })
          .then(function (r) {
            if (!r.ok) throw new Error(r.status === 404 ? "Ce clip n'existe plus." : "Erreur " + r.status);
            return r.text();
          });
        carte._texte.catch(function () { carte._texte = null; });
      }
      return carte._texte;
    }

    /* L'iPhone n'accepte de copier que pendant l'appui : on lui donne tout de
       suite une promesse du texte. Refusé quand même : le texte s'ouvre, avec
       son bouton « Copier tout ». */
    function copierLong(carte) {
      var texte = texteComplet(carte);
      var copie = window.ClipboardItem && navigator.clipboard && navigator.clipboard.write
        ? navigator.clipboard.write([new ClipboardItem({ "text/plain": texte.then(function (t) { return new Blob([t], { type: "text/plain" }); }) })])
        : Promise.reject(new Error("copie"));
      return copie.then(function () { E.toast("Texte copié."); }, function () { return texte.then(montrerTexte); }).catch(E.toastErr);
    }

    function agrandir(carte) {
      return texteComplet(carte).then(montrerTexte).catch(E.toastErr);
    }

    function montrerTexte(texte) {
      var f = E.feuille({
        titre: "Texte complet",
        large: true,
        html: '<textarea class="input mo-clip-plein" readonly aria-label="Texte complet"></textarea>' +
          '<div class="mo-feuille-bts"><button type="button" class="btn pri" data-tout>' + E.ic("copy", "s18") + "Copier tout</button>" +
          '<button type="button" class="btn gh" data-fermer>Fermer</button></div>',
      });
      var ta = f.el.querySelector("textarea");
      ta.value = texte;
      f.el.querySelector("[data-tout]").addEventListener("click", function (ev) { E.copier(ta.value, ev.currentTarget); });
    }

    function lireOrg(carte) {
      var tags = [];
      try { tags = JSON.parse(carte.dataset.tags || "[]"); } catch (_) { tags = []; }
      return { folder: carte.dataset.folder || "", tags: tags };
    }

    function montrerOrg(carte, org) {
      carte.dataset.folder = org.folder || "";
      carte.dataset.tags = JSON.stringify(org.tags || []);
      var zone = carte.querySelector(".mo-clip-org-l");
      if (!zone) return;
      var lien = function (p) { return "/clips?" + new URLSearchParams(p).toString(); };
      zone.innerHTML = (org.folder ? '<a class="mo-etq" href="' + E.esc(lien({ folder: org.folder })) + '">' + E.ic("lib", "s16") + E.esc(org.folder) + "</a>" : "")
        + (org.tags || []).map(function (t) { return '<a class="mo-etq" href="' + E.esc(lien({ tag: t })) + '">#' + E.esc(t) + "</a>"; }).join("");
      zone.hidden = !org.folder && !(org.tags || []).length;
    }

    function enregistrerOrg(carte, org) {
      return appel("POST", "/clips/" + encodeURIComponent(carte.dataset.clipId) + "/organize", org).then(function (d) {
        montrerOrg(carte, d.apres);
        return d;
      });
    }

    function organiser(carte) {
      var org = lireOrg(carte);
      var f = E.feuille({
        titre: "Dossier et étiquettes",
        html: '<form class="form" data-org>' +
          '<label><span class="lbl">Dossier</span><input class="input" type="text" name="folder" placeholder="Ex. : Travail / Projet A" autocomplete="off"></label>' +
          '<label><span class="lbl">Étiquettes</span><input class="input" type="text" name="tags" placeholder="Séparées par des virgules" autocomplete="off"></label>' +
          '<div class="mo-feuille-bts"><button type="button" class="btn" data-fermer>Annuler</button><button type="submit" class="btn pri">' + E.ic("check", "s18") + "Enregistrer</button></div></form>",
      });
      var form = f.el.querySelector("form");
      form.elements.folder.value = org.folder;
      form.elements.tags.value = org.tags.join(", ");
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var nouveau = {
          folder: form.elements.folder.value.trim(),
          tags: form.elements.tags.value.split(",").map(function (t) { return t.trim(); }).filter(Boolean),
        };
        E.occupe(form.querySelector('[type="submit"]'), function () {
          return enregistrerOrg(carte, nouveau).then(function (d) {
            f.fermer();
            E.toast("Dossier et étiquettes enregistrés.", {
              annuler: function () { return enregistrerOrg(carte, { folder: d.avant.folder || "", tags: d.avant.tags || [] }); },
            });
          }).catch(E.toastErr);
        });
      });
    }

    /* -------------------------------------------------------- code QR */
    function montrerQr(chemin) {
      var f = E.feuille({
        titre: "Code QR",
        html: '<div class="mo-qr"><img src="' + E.esc(chemin) + '/qr" alt="Code QR de cette page"></div>'
          + '<p class="soft mo-qr-note">Vise-le avec l\'appareil photo de l\'autre appareil.'
          + ' <button type="button" class="q" data-t="Code QR" data-d="Il ouvre cette page de MultiOutils. L\'autre appareil doit être connecté à la Passerelle : le code ne donne accès à rien tout seul." aria-label="Aide : Code QR">?</button></p>'
          + '<div class="mo-feuille-bts"><button type="button" class="btn" data-adresse>' + E.ic("copy", "s18") + 'Copier l\'adresse</button>'
          + '<button type="button" class="btn gh" data-fermer>Fermer</button></div>',
      });
      f.el.querySelector("[data-adresse]").addEventListener("click", function (ev) { E.copier(new URL(chemin, location.href).href, ev.currentTarget); });
    }

    /* ----------------------------------- choisir plusieurs éléments */
    var grille = document.querySelector("[data-lot]");
    var choix = null;   // { barre, dernier } pendant une sélection
    var genre = grille && grille.dataset.lot;

    function cartes() { return $$("[data-lot-id]", grille); }
    function choisies() { return cartes().filter(function (c) { return c.classList.contains("mo-choisi"); }); }
    function ids() { return choisies().map(function (c) { return c.dataset.lotId; }); }
    function combien(n) {
      var un = genre === "captures" ? "capture" : "clip";
      return n + " " + un + (n > 1 ? "s" : "");
    }

    function accord(mot, n) { return mot + (genre === "captures" ? "e" : "") + (n > 1 ? "s" : ""); }

    function cocher(carte, on) {
      carte.classList.toggle("mo-choisi", on);
      var ck = carte.querySelector(".mo-ck");
      if (ck) { ck.classList.toggle("on", on); ck.setAttribute("aria-checked", String(on)); }
    }

    function compter() {
      if (!choix) return;
      var n = choisies().length;
      choix.barre.querySelector(".compte").textContent = n + " " + accord("choisi", n);
      $$("[data-lot-action]", choix.barre).forEach(function (b) { b.disabled = b.dataset.lotAction !== "tout" && n === 0; });
    }

    function commencer(premiere) {
      if (!grille || choix) return;
      var barre = document.createElement("div");
      barre.className = "barre-act sel mo-lot-barre";
      barre.setAttribute("role", "toolbar");
      barre.setAttribute("aria-label", "Actions sur la sélection");
      var bouton = function (action, icone, texte, classe) {
        return '<button type="button" class="btn sm' + (classe || "") + '" data-lot-action="' + action + '" title="' + texte + '" aria-label="' + texte + '">'
          + E.ic(icone, "s18") + '<span class="lib">' + texte + "</span></button>";
      };
      barre.innerHTML = '<span class="compte" aria-live="polite"></span>'
        + bouton("tout", "checks", "Tout") + bouton("ranger", "lib", "Ranger") + bouton("zip", "download", "Zip")
        + bouton("supprimer", "trash", "Supprimer", " dn")
        + '<button type="button" class="ib" data-lot-fin aria-label="Quitter la sélection">' + E.ic("x") + "</button>";
      document.body.append(barre);
      document.body.classList.add("mode-sel");
      grille.classList.add("mo-choix");
      cartes().forEach(function (c) {
        var ck = document.createElement("span");
        ck.className = "ck sq mo-ck";
        ck.setAttribute("role", "checkbox");
        ck.setAttribute("aria-checked", "false");
        ck.innerHTML = E.ic("check", "s16");
        c.append(ck);
      });
      choix = { barre: barre, dernier: null };
      if (premiere) { cocher(premiere, true); choix.dernier = premiere; }
      compter();
    }

    function finir() {
      if (!choix) return;
      choix.barre.remove();
      choix = null;
      document.body.classList.remove("mode-sel");
      grille.classList.remove("mo-choix");
      cartes().forEach(function (c) { c.classList.remove("mo-choisi"); });
      $$(".mo-ck", grille).forEach(function (c) { c.remove(); });
    }

    function basculer(carte, jusqua) {
      var toutes = cartes(), on = !carte.classList.contains("mo-choisi");
      if (jusqua && choix.dernier && toutes.indexOf(choix.dernier) >= 0) {
        var a = toutes.indexOf(choix.dernier), b = toutes.indexOf(carte);
        toutes.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(function (c) { cocher(c, true); });
      } else cocher(carte, on);
      choix.dernier = carte;
      compter();
    }

    /* Le rangement d'une capture, sous son nom dans la galerie. */
    function montrerRangement(liste) {
      liste.forEach(function (r) {
        var c = cartes().filter(function (x) { return x.dataset.lotId === r.id; })[0];
        if (!c) return;
        if (genre === "clips") { montrerOrg(c, r); return; }
        var sous = c.querySelector(".mo-shot-sous");
        sous.textContent = sous.textContent.split(" · ")[0] + (r.folder ? " · " + r.folder : "");
        var zone = c.querySelector(".mo-shot-tags");
        if (!zone) { zone = document.createElement("span"); zone.className = "mo-shot-tags"; c.querySelector(".mo-shot-meta").append(zone); }
        zone.innerHTML = r.tags.map(function (t) { return '<span class="mo-etq">' + E.esc(t) + "</span>"; }).join("");
        zone.hidden = !r.tags.length;
      });
    }

    function ranger() {
      var liste = ids();
      var f = E.feuille({
        titre: "Ranger " + combien(liste.length),
        html: '<form class="form">'
          + '<label><span class="lbl">Dossier</span><input class="input" type="text" name="folder" list="mo-dossiers" placeholder="Laisser vide pour ne rien changer" autocomplete="off"></label>'
          + '<label class="mo-lot-sans"><input class="sw" type="checkbox" name="sans"><span>Sortir de leur dossier</span></label>'
          + '<label><span class="lbl">Étiquettes à ajouter</span><input class="input" type="text" name="ajouter" placeholder="Séparées par des virgules" autocomplete="off"></label>'
          + '<label><span class="lbl">Étiquettes à enlever</span><input class="input" type="text" name="retirer" placeholder="Séparées par des virgules" autocomplete="off"></label>'
          + '<div class="mo-feuille-bts"><button type="button" class="btn" data-fermer>Annuler</button><button type="submit" class="btn pri">' + E.ic("check", "s18") + "Ranger</button></div></form>",
      });
      var form = f.el.querySelector("form"), champs = form.elements;
      champs.sans.addEventListener("change", function () { champs.folder.disabled = champs.sans.checked; });
      var mots = function (v) { return v.split(",").map(function (t) { return t.trim(); }).filter(Boolean); };
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var corps = { action: "ranger", ids: liste, ajouter: mots(champs.ajouter.value), retirer: mots(champs.retirer.value) };
        var dossier = champs.folder.value.trim();
        if (champs.sans.checked) corps.folder = ""; else if (dossier) corps.folder = dossier;
        if (corps.folder === undefined && !corps.ajouter.length && !corps.retirer.length) { champs.folder.focus(); return; }
        E.occupe(form.querySelector('[type="submit"]'), function () {
          return appel("POST", "/" + genre + "/lot", corps).then(function (d) {
            f.fermer();
            finir();
            montrerRangement(d.apres);
            E.toast(combien(d.nombre) + " " + accord("rangé", d.nombre) + ".", {
              annuler: function () {
                return appel("POST", "/" + genre + "/lot", { action: "remettre", avant: d.avant }).then(function () { montrerRangement(d.avant); });
              },
            });
          }).catch(E.toastErr);
        });
      });
    }

    function supprimerLot() {
      var liste = choisies(), n = liste.length;
      E.confirmer("Suppression du site, sans retour possible." + (genre === "captures" ? " Le logiciel garde ses copies." : ""),
        { titre: "Supprimer " + combien(n) + " ?", ok: "Supprimer", danger: true }).then(function (ok) {
        if (!ok) return;
        appel("POST", "/" + genre + "/lot", { action: "supprimer", ids: ids() }).then(function (d) {
          finir();
          liste.forEach(function (c) { c.remove(); });
          var compte = document.querySelector(".page-t .n");
          if (compte) compte.textContent = String(Math.max(0, Number(compte.textContent) - d.nombre));
          E.toast(combien(d.nombre) + " " + accord("supprimé", d.nombre) + ".");
          if (!cartes().length) setTimeout(function () { location.reload(); }, 900);
        }).catch(E.toastErr);
      });
    }

    /* Même limite que le site (LOT_MAXI) : prévenir avant, pas après la feuille remplie. */
    var LOT_MAXI = 300;
    function agirLot(action) {
      if (action !== "tout" && choisies().length > LOT_MAXI) {
        E.toast("Pas plus de " + LOT_MAXI + " à la fois : décoches-en quelques-uns.", { erreur: true });
        return;
      }
      if (action === "tout") {
        var toutes = cartes(), on = choisies().length < toutes.length;
        toutes.forEach(function (c) { cocher(c, on); });
        compter();
      } else if (action === "ranger") ranger();
      else if (action === "supprimer") supprimerLot();
      else if (action === "zip") {
        var a = document.createElement("a");
        a.href = "/" + genre + "/zip?ids=" + ids().join(".");
        a.download = "";
        document.body.append(a);
        a.click();
        a.remove();
        E.toast("Le zip se prépare et se télécharge.");
      }
    }

    if (grille) {
      /* Au doigt : un appui long commence le choix (sauf sur un texte de clip,
         qu'on doit pouvoir sélectionner, et sur les boutons). */
      var minuterie = null, x0 = 0, y0 = 0, avale = false, doigt = false;
      var arreter = function () { clearTimeout(minuterie); minuterie = null; };
      grille.addEventListener("pointerdown", function (e) {
        doigt = e.pointerType !== "mouse";
        avale = false;
        arreter();
        var carte = e.target.closest("[data-lot-id]");
        if (choix || !doigt || !carte || e.target.closest("pre, button, .mo-clip-org-l")) return;
        x0 = e.clientX; y0 = e.clientY;
        minuterie = setTimeout(function () {
          minuterie = null;
          avale = true;
          if (navigator.vibrate) navigator.vibrate(12);
          commencer(carte);
        }, 480);
      });
      grille.addEventListener("pointermove", function (e) {
        if (minuterie && (Math.abs(e.clientX - x0) > 9 || Math.abs(e.clientY - y0) > 9)) arreter();
      }, { passive: true });
      ["pointerup", "pointercancel"].forEach(function (n) { grille.addEventListener(n, arreter); });
      grille.addEventListener("contextmenu", function (e) { if (doigt && (choix || minuterie)) e.preventDefault(); });
      grille.addEventListener("dragstart", function (e) { if (choix) e.preventDefault(); });
      /* Pendant le choix, toucher une carte la coche au lieu de l'ouvrir. */
      grille.addEventListener("click", function (e) {
        if (avale) { avale = false; e.preventDefault(); e.stopPropagation(); return; }
        var carte = choix && e.target.closest("[data-lot-id]");
        if (!carte) return;
        e.preventDefault();
        e.stopPropagation();
        basculer(carte, e.shiftKey);
      }, true);
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && choix && !document.body.classList.contains("overlay-ouvert")) finir();
      });
    }

    /* --------------------------------------------- menus « ⋯ » et clics */
    function menuDe(btn) {
      var tpl = document.getElementById(btn.dataset.moMenu);
      if (!tpl) return;
      var carte = btn.closest(".mo-clip");
      var items = $$("button", tpl.content).map(function (b) {
        return {
          icone: b.dataset.icone || "dot",
          texte: b.textContent.trim(),
          danger: b.hasAttribute("data-danger"),
          action: function () {
            if (b.dataset.href) { location.href = b.dataset.href; return; }
            if (b.dataset.form) {
              var form = document.getElementById(b.dataset.form);
              if (form && form.requestSubmit) form.requestSubmit(); else if (form) form.submit();
              return;
            }
            if (b.dataset.action === "agrandir") agrandir(carte);
            else if (b.dataset.action === "organiser") organiser(carte);
            else if (b.dataset.action === "qr") montrerQr(b.dataset.qr);
          },
        };
      });
      E.menu(btn, items);
    }

    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-lot-choisir]")) { if (choix) finir(); else commencer(null); return; }
      var la = e.target.closest("[data-lot-action]");
      if (la) { agirLot(la.dataset.lotAction); return; }
      if (e.target.closest("[data-lot-fin]")) { finir(); return; }

      var m = e.target.closest("[data-mo-menu]");
      if (m) { e.preventDefault(); menuDe(m); return; }

      var ag = e.target.closest("[data-agrandir]");
      if (ag) { agrandir(ag.closest(".mo-clip")); return; }

      var cp = e.target.closest("[data-copy]");
      if (cp) {
        var clip = cp.closest(".mo-clip"), debut = clip && clip.querySelector("[data-clip]");
        if (!debut) return;
        if (!debut.hasAttribute("data-long")) { E.copier(debut.textContent || "", cp); return; }
        E.occupe(cp, function () { return copierLong(clip); });
        return;
      }

      /* -------------------------------- filtres (feuille sur téléphone) */
      var fb = e.target.closest("[data-filtres]");
      if (fb) {
        var form = document.getElementById(fb.dataset.filtres);
        if (!form) return;
        var clone = form.cloneNode(true);
        clone.removeAttribute("id");
        clone.classList.add("mo-dans-feuille");
        E.feuille({ titre: "Filtres", html: "" }).corps.append(clone);
      }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer);
  else demarrer();
})();
