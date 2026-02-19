const dom = {
    main : {
        fname_area : document.getElementById("firstname_area"),
        lname_area : document.getElementById("lastname_area"),
        email_area : document.getElementById("email_area"),
        mobile_area : document.getElementById("mobile_area"),
        address_area : document.getElementById("address_area"),
        postcode_area : document.getElementById("postcode_area"),
        country_area : document.getElementById("country_area"),

        save_button : document.getElementById("save_button")
    },
    jobs : {
        bookmarks_parent : document.getElementById("bookmarks"),
        bookmarks : document.getElementById("bookmarks_raw"),
    },
    experience : {
        container : document.getElementById("experience_container"),
        save : document.getElementById("save_experience"),
        add : document.getElementById("add_experience")
    },
    education : {
        container : document.getElementById("education_container"),
        save : document.getElementById("save_education"),
        add : document.getElementById("add_education")
    },
    responses : {
        container : document.getElementById("responses_container")
    },

    debug_output : document.getElementById("show")
};

dom.main.save_button.addEventListener('click', ValidateForm);

dom.experience.save.addEventListener('click', ValidateExperience);
dom.experience.add.addEventListener('click', AddExperienceField);

dom.education.save.addEventListener('click', ValidateEducation);
dom.education.add.addEventListener('click', AddEducationField);

// load current stored profile
chrome.storage.local.get(
    ["firstName", "lastName", "email", "mobile", "address", "postcode", "country", "experience", "education", "saved_responses"],
    (data) =>
    {
        const profile = {
            firstName : data.firstName ?? "",
            lastName : data.lastName ?? "",
            email : data.email ?? "",
            mobile : data.mobile ?? "",
            address : data.address ?? "",
            postcode : data.postcode ?? "",
            country : data.country ?? "",

            experience : data.experience ?? "",
            education : data.education ?? "",

            saved_responses : data.saved_responses ?? ""
        };

        dom.main.fname_area.value = profile.firstName;
        dom.main.lname_area.value = profile.lastName;
        dom.main.email_area.value = profile.email;
        dom.main.mobile_area.value = profile.mobile;
        dom.main.address_area.value = profile.address;
        dom.main.postcode_area.value = profile.postcode;
        dom.main.country_area.value = profile.country;

        if(profile.experience!="")
            AddExperienceField(...(profile.experience));
        else if (profile.experience.length === 0)
            AddExperienceField();

        if(profile.education!="")
            AddEducationField(...(profile.education));
        else if (profile.education.length === 0)
            AddEducationField();

        if(profile.saved_responses.length > 0)
        {
            LoadSavedResponses(profile.saved_responses);
        }
        // print the full profile
        dom.debug_output.textContent = JSON.stringify(profile, null, 2);
    }
)

LoadSavedJobs();

function LoadSavedJobs() {
    dom.jobs.bookmarks_parent.replaceChildren();
    chrome.bookmarks.search({ title : "OneUp Saved Jobs"}, (results) => {
        let folderID = results[0].id;
        chrome.bookmarks.getChildren(folderID, (children) => {
            children.forEach(child => {
                // the primary container for a job
                const listItem = document.createElement('div');
                listItem.classList.add("job");
                listItem.classList.add("objects_inline");

                // container for items floating left (text)
                const textContainer = document.createElement('div');
                listItem.appendChild(textContainer);

                // link to the job + job title
                const link = document.createElement('a');
                link.href = child.url;
                link.textContent = child.title;
                textContainer.appendChild(link);

                // date the job was saved
                const dateElement = document.createElement('p');
                dateElement.textContent = "Saved on: " + new Date(child.dateAdded);
                textContainer.appendChild(dateElement);

                // delete button
                const deleteJob = document.createElement('button');
                deleteJob.textContent = "Remove";
                deleteJob.addEventListener('click', () => {
                    DeleteSavedJob(child.id);
                });
                listItem.appendChild(deleteJob);

                // add to the dom
                dom.jobs.bookmarks_parent.appendChild(listItem);
            });
            dom.jobs.bookmarks.textContent = JSON.stringify(children);
        })
    })
}

function LoadSavedResponses(responses) {
    dom.responses.container.replaceChildren();
    responses.forEach((r,index) => {
        // the primary container for a job
        const listItem = document.createElement('div');
        listItem.classList.add("job");

        // container for items floating left (text)
        const topContainer = document.createElement('div');
        listItem.appendChild(topContainer);
        topContainer.classList.add("ojects_inline");

        const tag = document.createElement('p');
        tag.textContent = r.origin + " on " + r.date;
        topContainer.appendChild(tag);

        // delete button
        const deleteResponse = document.createElement('button');
        deleteResponse.textContent = "Remove";
        deleteResponse.addEventListener('click', () => {
            DeleteSavedResponse(index);
        });
        topContainer.appendChild(deleteResponse);

        const response_box = document.createElement('textarea');
        response_box.value = r.content;
        Object.assign(response_box.style, {
            width: '300px'
        });
        response_box.rows = 4;
        listItem.appendChild(response_box);

        // add to the dom
        dom.responses.container.appendChild(listItem);
    })
}

function ValidateForm()
{
    const profile = {
        firstName : dom.main.fname_area.value,
        lastName : dom.main.lname_area.value,
        email : dom.main.email_area.value,
        mobile : dom.main.mobile_area.value,
        address : dom.main.address_area.value,
        postcode : dom.main.postcode_area.value,
        country : dom.main.country_area.value,
    }
    // logic to properly validate choices here

    chrome.storage.local.set(profile, () => {
        dom.debug_output.textContent = JSON.stringify(profile, null, 2);
        alert("Profile updated successfully.")
    })
}

function AddExperienceField(fill = { position : "", company : "", description : "" })
{
    // container for the experience fields
    const fieldContainer = document.createElement('div');
    fieldContainer.classList.add("form");

    fieldContainer.appendChild(GetSubfield("Position Title", fill.position));
    fieldContainer.appendChild(GetSubfield("Company Name", fill.company));
    fieldContainer.appendChild(GetSubfield("Description", fill.description, 10));

    dom.experience.container.appendChild(fieldContainer);
}

function AddEducationField(fill = { certification_type : "", study_area: "", major : "", school : "", description : "" })
{
    // container for the experience fields
    const fieldContainer = document.createElement('div');
    fieldContainer.classList.add("form");

    fieldContainer.appendChild(GetSubfield("Institution / School", fill.school));
    fieldContainer.appendChild(GetSubfield("Certification Level", fill.certification_type));
    fieldContainer.appendChild(GetSubfield("Area of Study", fill.study_area));
    fieldContainer.appendChild(GetSubfield("Major", fill.major));
    fieldContainer.appendChild(GetSubfield("Description", fill.description, 10));

    dom.education.container.appendChild(fieldContainer);
}

function ValidateExperience()
{
    let experienceList = [];
    // for each child in dom.experience
    Array.from(dom.experience.container.children).forEach( experienceGroup => {
        const p = experienceGroup.children[0].children[1].value;
        const c = experienceGroup.children[1].children[1].value;
        const d = experienceGroup.children[2].children[1].value;

        const thisJob = {
            position : p,
            company : c,
            description : d
        };
        if(p!=""&&c!="")
            experienceList.push(thisJob);
    });

    chrome.storage.local.set({experience : experienceList}, () => {
        alert("Experience updated successfully.");
    });
}

function ValidateEducation()
{
    let educationList = [];
    // for each child in dom.experience
    Array.from(dom.education.container.children).forEach( educationGroup => {
        const s = educationGroup.children[0].children[1].value;
        const c = educationGroup.children[1].children[1].value;
        const a = educationGroup.children[2].children[1].value;
        const m = educationGroup.children[3].children[1].value;
        const d = educationGroup.children[4].children[1].value;

        const thisEducation = {
            certification_type : c,
            study_area : a,
            major : m,
            school : s,
            description : d
        };
        if(s!=""&&c!="")
            educationList.push(thisEducation);
    });

    chrome.storage.local.set({education : educationList}, () => {
        alert("Education updated successfully.");
    });
}

function GetSubfield(field_title, field_prefill, rows = 2)
{
    const container = document.createElement('div');
    container.classList.add("form_item");

    const heading = document.createElement('strong');
    heading.textContent = field_title;

    const field = document.createElement('textarea');
    field.textContent = field_prefill;
    field.rows = rows;

    container.appendChild(heading);
    container.appendChild(field);
    return container;
}

function DeleteSavedJob(bookmark_id)
{
    if(confirm("This action cannot be undone. Confirm?"))
    {
        chrome.bookmarks.remove(bookmark_id);
        LoadSavedJobs();
    }
}
function DeleteSavedResponse(response_index)
{
    if(confirm("This action cannot be undone. Confirm?"))
    {
        chrome.storage.local.get({ saved_responses : []}, (result) => {
            const items = result.saved_responses;
            items.splice(response_index,1);
            chrome.storage.local.set({ saved_responses : items}, () => {
                console.log("deleted response, " + items);

                chrome.storage.local.get({ saved_responses : []}, (updated) => {
                    LoadSavedResponses(updated);
                });
            });
        });     
    }
}