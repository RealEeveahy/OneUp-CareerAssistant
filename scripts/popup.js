document.addEventListener('DOMContentLoaded', async () => {
    chrome.storage.local.get(null, (data) => {
        // button in the popup
        const scriptButton = document.getElementById('run-button');
        scriptButton.addEventListener('click', () => {
            console.log(JSON.stringify(data));
            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                chrome.scripting.executeScript({
                    target: { tabId: tabs[0].id },
                    func: FillForm,
                    args: [data]
                });
            });
        });


        // response suggestions ui toggle
        const toggle = document.getElementById("suggest-toggle");
        // load state
        chrome.storage.local.get({ enabled: false }, ({enabled}) => {
            toggle.checked = enabled;
        });
        toggle.addEventListener('change', () => {
            const enabled = toggle.checked;
            console.log('toggled to '+ enabled);
            chrome.storage.local.set({enabled});

            // enabled logic only temporarily
            if(enabled)
            {
                chrome.tabs.query({ active : true, currentWindow: true}, (tabs) => {
                    chrome.scripting.executeScript({
                        target: {tabId: tabs[0].id},
                        func : AddPageListeners,
                        args : [data]
                    });
                });        
            }
        });
    });

    const bookmarkButton = document.getElementById("bookmark-button");
    const bookmarkField = document.getElementById("bookmark-name-area");
    
    bookmarkButton.addEventListener('click', () => {
        chrome.tabs.query({ active: true, currentWindow: true}, (tabs) => {
            let tab = tabs[0];

            const bookmark_name = function() {
                if(bookmarkField.value != "")
                    return bookmarkField.value;
                else
                    return tab.title;
            }

            chrome.bookmarks.search({ title : "OneUp Saved Jobs" }, (results) => {
                let folder = results.find(b => !b.url);

                //create the folder if it does not exist
                if(!folder)
                {
                    chrome.bookmarks.create(
                        { title : "OneUp Saved Jobs" },
                        (newFolder) => CreateBookmark(newFolder.id)
                    );
                } else {
                    CreateBookmark(folder.id);
                }

                function CreateBookmark(folderID)
                {
                    chrome.bookmarks.create({
                        'parentId' : folderID, 
                        'title' : bookmark_name(),
                        'url' : tab.url
                    });
                }
            })
        })
    })
});

function FillForm(profile)
{
    function DetermineAreaPurpose(placeholder, modelName, fieldName, profile)
    {
        function MatchTo(keywords)
        {
            for(const kw of keywords)
                if(placeholder.includes(kw) || modelName.includes(kw) || fieldName.includes(kw)) return true;
            return false;
        }
        // match up both the placeholder text and model name to a dictionary of outcomes in order to determine the appropriate response
        if(MatchTo([ "phone", "mobile" ])) return profile.mobile;
        else if(MatchTo([ "summary" ]))
        {
            // try to place appropriate summaries where requested
            if (MatchTo([ "school", "institute", "institution" ])) return profile.education[0].description;
            else if (MatchTo([ "work", "position", "job" ])) return profile.experience[0].description;
        }
        else if(MatchTo([ "name" ]))
        {
            //field is a name field of some type
            if(MatchTo([ "first" ])) return profile.firstName;
            else if(MatchTo([ "last", "surname" ])) return profile.lastName;
            else if(MatchTo([ "full" ])) return profile.firstName + " " + profile.lastName;
            else if (MatchTo([ "school", "institute", "institution" ])) return profile.education[0].school;
            else if (MatchTo([ "company" ])) return profile.experience[0].company;
            else return profile.firstName; // default to first name as a fallback
        }
        else if (MatchTo([ "title", "position" ])) return profile.experience[0].position; 
        else if (MatchTo([ "field", "area", "study" ])) return profile.education[0].study_area;
        else if (MatchTo([ "major" ])) return profile.education[0].major; 
        
        else {
            console.log(`Failed to determine input purpose. \nPrompts: ${placeholder} ${modelName}`);
            return "";
        }
    }

    //get all input areas
    const formAreas = document.querySelectorAll("input, textarea");

    console.log(JSON.stringify(profile));

    if(formAreas.length == 0) alert("No areas found to fill");
    if(JSON.stringify(profile) == {}) alert("The found profile was empty");

    // attempt to assign the value appropriately
    formAreas.forEach(element => {

        let areaPrompt = element.placeholder.toLowerCase();
        let areaName = element.getAttribute("name") != null ? element.getAttribute("name").toLowerCase() : null;
        let areaModelName = element.getAttribute("ng-model") != null ? element.getAttribute("ng-model").toLowerCase() : null;

        if(element.type == "text") {
            element.value = DetermineAreaPurpose(areaPrompt, areaModelName, areaName, profile);
        }
        else if(element.type == "email") element.value = profile.email;
        else if (element.type == "date")
        {
            // implement date selections and use them here
        }
        else if(element.type == "file")
        {
            // possible file upload function
        }
        else if (element.type == null || element.type == "textarea")
        {
            // textArea? temporary
            element.value = DetermineAreaPurpose(areaPrompt, areaModelName, areaName, profile);
        }
        else {
            console.log(`encountered an unknown input type: ${element.type}`);
        }
    });
}

function AddPageListeners(profile)
{
    const formAreas = document.querySelectorAll("input, textarea");

    let suggestBoxes = [];

    ///
    ///convert this to a class later
    ///
    formAreas.forEach(element => {
        const suggestion = document.createElement('div');
        // add the styles
        Object.assign(suggestion.style, {    
            position: 'fixed',
            zindex: '2147483647',
            border: '1px solid #ccc',
            borderRadius: '6px',
            padding: '8px 12px',
            background : 'white',
            pointerEvents: 'auto',
            maxWidth: '400px'
        })
        document.body.appendChild(suggestion);

        /// Suggestion subdividers

        // save button
        const saveSub = document.createElement('div');
        const saveButton = document.createElement('button');
        saveButton.textContent = "Save Response";
        saveButton.addEventListener('click', () => {
            // load the list of saved responses, add the new response, save all
            chrome.storage.local.get({['saved_responses'] : []}, (result) => {
                const items = result['saved_responses'];

                const newResponse = {
                    content : element.value,
                    date : (new Date()).toISOString().split('T')[0],
                    origin : "'" + (element.placeholder ?? element.getAttribute("name")) + "' from : " + getCurrentTab().name
                }
                items.push(newResponse);

                chrome.storage.local.set({['saved_responses']: items}, () => {
                    console.log("Saved response successfully");
                })
            })
        });
        saveSub.appendChild(saveButton);
        suggestion.appendChild(saveSub);

        // update profile section

        // suggestions
        const suggestSub = document.createElement('div');
        suggestSub.textContent = "Suggested Responses - Click to paste!";
        suggestion.appendChild(suggestSub);
        const suggestScroller = document.createElement('div');
        suggestScroller.classList.add("scrollable");
        suggestSub.appendChild(suggestScroller);

        function getSuggestionButton(content) {
            const b = document.createElement('button');
            b.classList.add("suggest_button");
            b.textContent = content.slice(0, 99) + "...";

            b.addEventListener('click', () => {
                element.value = content;
            });

            return b;
        }
        
        suggestScroller.appendChild(getSuggestionButton(profile.education[0].description));
        suggestScroller.appendChild(getSuggestionButton(profile.experience[0].description));
        profile.saved_responses.forEach(response => {
            suggestScroller.appendChild(getSuggestionButton(response.content));
        });

        // default
        const defaultSub = document.createElement('div');
        defaultSub.textContent = "You're not supposed to see this!";
        suggestion.appendChild(defaultSub);

        suggestion.style.display = 'none';

        suggestBoxes.push(suggestion);

        element.addEventListener('focus', () => {
            suggestBoxes.forEach(box => { box.style.display = 'none'; });
            suggestion.style.display = 'block';
            
            const rect = element.getBoundingClientRect();

            suggestion.style.top = `${rect.bottom + 6}px`;
            suggestion.style.left = `${rect.left + 6}px`;

            
            if(element.value.length === 0)
            {
                // if (find (input prompt in list of misc saved responses)) suggest previous response
                saveSub.style.display = 'none';
                suggestSub.style.display = 'block';
                defaultSub.style.display = 'none';
            }
            else 
            {
                //offer to save a given response 
                saveSub.style.display = 'block';
                suggestSub.style.display = 'none';
                defaultSub.style.display = 'none';
            }
        })
        element.addEventListener('blur', () => {
            //suggestion.style.display = 'none';
        })
    })

    console.log("OneUp listeners attached.");
}

async function getCurrentTab() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true})
    console.log(tab);
    return tab[0];
}