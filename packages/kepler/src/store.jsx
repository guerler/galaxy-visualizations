import { createStore, combineReducers, applyMiddleware, compose } from "redux";
import { keplerGlReducer, enhanceReduxMiddleware } from "@kepler.gl/reducers";
import { aiAssistantReducer } from "@kepler.gl/ai-assistant";
import thunk from "redux-thunk";

function storeFactory() {
    // Use the Kepler reducer with the side panel hidden on start up
    const customizedKeplerReducer = keplerGlReducer.initialState({
        uiState: {
            activeSidePanel: null,
            currentModal: null,
        },
    });

    // Build full Redux store, with the AI assistant's state and Kepler's under `demo`, where the assistant reads them
    const reducers = combineReducers({
        demo: combineReducers({
            keplerGl: customizedKeplerReducer,
            aiAssistant: aiAssistantReducer,
        }),
    });

    const middlewares = enhanceReduxMiddleware([thunk]);
    const composeEnhancers = window.__REDUX_DEVTOOLS_EXTENSION_COMPOSE__ || compose;
    return createStore(reducers, {}, composeEnhancers(applyMiddleware(...middlewares)));
}

export default storeFactory;
